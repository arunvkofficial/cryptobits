from fastapi import FastAPI, WebSocket, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Optional, Any
import asyncio
import json
import time
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
import networkx as nx
from datetime import datetime, timezone
import uuid
import logging
from contextlib import asynccontextmanager
from concurrent.futures import ThreadPoolExecutor
import threading
from collections import defaultdict, Counter
import hashlib
import base64
import re
import aiohttp  # Added for async HTTP requests

# Initialize logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize FastAPI app with lifespan
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifespan context manager for startup and shutdown"""
    # Startup logic
    logger.info("Starting application...")
    
    # Start transaction fetching task
    asyncio.create_task(transaction_fetcher())
    logger.info("Started transaction fetcher background task")
    
    yield
    
    # Shutdown logic
    logger.info("Shutting down application...")

# Initialize FastAPI app with lifespan
app = FastAPI(
    title="Breaking the Chain - Bitcoin Transaction Monitor",
    description="Advanced forensic tool for detecting illicit cryptocurrency transactions",
    lifespan=lifespan
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global variables for storing data
transactions_db = {}
risk_scores_db = {}
clusters_db = {}
analysis_results_db = {}
api_stats = defaultdict(lambda: {"success": 0, "error": 0, "last_fetch": 0})

# Initialize blockchain API endpoints (free APIs without keys)
BLOCKCHAIN_APIS = {
    "blockcypher": {
        "url": "https://api.blockcypher.com/v1/btc/main/txs",
        "enabled": True,
        "headers": {"User-Agent": "BTC-Monitor/2.0"},
        "rate_limit": 100
    },
    "blockchain_info": {
        "url": "https://blockchain.info/unconfirmed-transactions?format=json",
        "enabled": True,
        "headers": {"User-Agent": "BTC-Monitor/2.0"},
        "rate_limit": 100
    },
    "mempool_space": {
        "url": "https://mempool.space/api/mempool/recent",
        "enabled": True,
        "headers": {"User-Agent": "BTC-Monitor/2.0"},
        "rate_limit": 100
    },
    "etherscan": {
        "url": "https://api.etherscan.io/api?module=account&action=txlist&address={}&startblock=0&endblock=99999999&sort=desc&apikey=3D9ZYDQY9PF46D3SBKPIRU57WFUSHXUZNW",
        "enabled": False,  # Disabled by default as it requires API key
        "headers": {"User-Agent": "BTC-Monitor/2.0"},
        "rate_limit": 5
    }
}

# Models
class Transaction(BaseModel):
    hash: str
    from_address: str
    to_address: str
    amount: float
    fee: float
    timestamp: str
    confirmations: int
    source: str
    risk_level: str
    risk_score: int
    indicators: List[str]
    block_number: Optional[int] = None
    inputs: int
    outputs: int
    is_mixing: bool = False
    is_chain_hopping: bool = False
    is_peel_chain: bool = False
    chain_length: Optional[int] = None

class WalletAnalysis(BaseModel):
    wallet_address: str
    risk_score: int
    risk_level: str
    cluster_id: Optional[str]
    transactions: List[Transaction]
    analysis_report: str
    associated_addresses: List[str]
    transaction_history: List[Dict]
    risk_factors: List[str]

class Cluster(BaseModel):
    id: str
    wallet_addresses: List[str]
    transaction_count: int
    highest_risk: int
    risk_level: str
    analysis_report: str
    cluster_type: str  # mixing, chain_hopping, peel_chain, etc.
    suspicious_patterns: List[str]
    first_seen: str
    last_seen: str

class AnalysisRequest(BaseModel):
    wallet_address: str
    transaction_hash: Optional[str]
    timeframe: str = "all"

class RiskFactor(BaseModel):
    factor: str
    description: str
    severity: str  # low, medium, high

class SuspiciousPattern(BaseModel):
    pattern_type: str  # mixing, chain_hopping, peel_chain
    description: str
    confidence: float
    affected_addresses: List[str]

class TransactionFilter(BaseModel):
    min_amount: Optional[float] = None
    max_amount: Optional[float] = None
    min_fee: Optional[float] = None
    max_fee: Optional[float] = None
    date_from: Optional[str] = None
    date_to: Optional[str] = None
    risk_levels: Optional[List[str]] = None
    sources: Optional[List[str]] = None

# Advanced risk scoring engine
class RiskScoringEngine:
    def __init__(self):
        self.pattern_weights = {
            "high_value_transfer": 30,
            "complex_input_structure": 20,
            "many_outputs": 25,
            "low_transaction_fee": 15,
            "rapid_movement": 20,
            "darknet_association": 40,
            "exchange_link": 30,
            "mixer_activity": 35,
            "chain_hopping": 30,
            "peel_chain": 25
        }
        
        # Predefined risky addresses (simulated)
        self.risky_addresses = {
            "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",  # Satoshi's address
            "3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy",  # Bitcoin Foundation
            "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq"  # Known exchange address
        }
    
    def calculate_risk_score(self, transaction: dict) -> tuple:
        """Calculate risk score based on transaction characteristics"""
        risk_score = 0
        indicators = []
        risk_level = "low"
        
        # Safely convert values to numeric types
        try:
            amount = float(transaction.get('amount', 0))
            fee = float(transaction.get('fee', 0))
            inputs = int(float(transaction.get('inputs', 0)) if transaction.get('inputs') else 0)
            outputs = int(float(transaction.get('outputs', 0)) if transaction.get('outputs') else 0)
            confirmations = int(float(transaction.get('confirmations', 0)) if transaction.get('confirmations') else 0)
        except (ValueError, TypeError, AttributeError):
            # If conversion fails, use defaults
            amount = 0
            fee = 0
            inputs = 0
            outputs = 0
            confirmations = 0
        
        # Check for high-value transactions
        if amount > 100:
            risk_score += self.pattern_weights["high_value_transfer"]
            indicators.append('High value transfer')
        
        # Check for complex input structures
        if inputs > 5:
            risk_score += self.pattern_weights["complex_input_structure"]
            indicators.append('Complex input structure')
        
        # Check for many outputs
        if outputs > 10:
            risk_score += self.pattern_weights["many_outputs"]
            indicators.append('Many outputs')
        
        # Check for low transaction fees
        if fee < amount * 0.001:
            risk_score += self.pattern_weights["low_transaction_fee"]
            indicators.append('Low transaction fee')
        
        # Check for rapid movement
        if confirmations == 0:
            try:
                timestamp = transaction.get('timestamp', 0)
                if isinstance(timestamp, str):
                    # Parse timestamp string if needed
                    if 'T' in timestamp:
                        # ISO format
                        timestamp = datetime.fromisoformat(timestamp.replace('Z', '+00:00')).timestamp()
                    else:
                        timestamp = float(timestamp)
                if timestamp > time.time() - 300:
                    risk_score += self.pattern_weights["rapid_movement"]
                    indicators.append('Rapid movement')
            except:
                pass  # If timestamp parsing fails, just skip this check
        
        # Check for risky addresses
        from_addr = transaction.get('from_address', '')
        if from_addr in self.risky_addresses:
            risk_score += self.pattern_weights["darknet_association"]
            indicators.append('Darknet association')
        
        # Determine risk level
        if risk_score >= 70:
            risk_level = 'high'
        elif risk_score >= 40:
            risk_level = 'medium'
        else:
            risk_level = 'low'
        
        return risk_level, risk_score, indicators

# Pattern detection algorithms
class PatternDetector:
    def __init__(self):
        self.risk_engine = RiskScoringEngine()
    
    def detect_mixing_pattern(self, transactions: List[Transaction]) -> List[Transaction]:
        """Detect mixing patterns in transactions"""
        mixing_transactions = []
        for tx in transactions:
            if tx.inputs > 3 and tx.outputs > 3:
                tx.is_mixing = True
                mixing_transactions.append(tx)
        return mixing_transactions
    
    def detect_chain_hopping_pattern(self, transactions: List[Transaction]) -> List[Transaction]:
        """Detect chain hopping patterns"""
        chain_hopping_transactions = []
        return chain_hopping_transactions  # Placeholder
    
    def detect_peel_chain_pattern(self, transactions: List[Transaction]) -> List[Transaction]:
        """Detect peel chain patterns"""
        peel_chain_transactions = []
        return peel_chain_transactions  # Placeholder

# Initialize components
risk_engine = RiskScoringEngine()
pattern_detector = PatternDetector()

# Helper functions
def safe_convert(value, target_type, default=0):
    """Safely convert value to target type"""
    try:
        if value is None:
            return default
        return target_type(value)
    except (ValueError, TypeError, AttributeError):
        return default

async def fetch_api_data(url: str, headers: dict = None, timeout: int = 10) -> dict:
    """Asynchronous API data fetching"""
    try:
        async with aiohttp.ClientSession() as session:
            async with session.get(url, headers=headers, timeout=aiohttp.ClientTimeout(total=timeout)) as response:
                if response.status == 200:
                    return await response.json()
                else:
                    logger.error(f"API error: {response.status} for URL: {url}")
                    return None
    except Exception as e:
        logger.error(f"Request failed for URL {url}: {e}")
        return None

async def fetch_blockcypher_transactions() -> List[dict]:
    """Fetch transactions from BlockCypher API"""
    if not BLOCKCHAIN_APIS["blockcypher"]["enabled"]:
        return []
    
    try:
        url = BLOCKCHAIN_APIS["blockcypher"]["url"]
        data = await fetch_api_data(url, BLOCKCHAIN_APIS["blockcypher"]["headers"])
        
        if not data:
            return []
            
        api_stats["blockcypher"]["success"] += 1
        transactions = []
        
        for tx in data[:10]:  # Limit to 10 transactions
            # Handle BlockCypher's response format
            inputs = tx.get("inputs", [])
            outputs = tx.get("outputs", [])
            
            # Get first input and output addresses
            from_addr = inputs[0].get("addresses", [""])[0] if inputs else ""
            to_addr = outputs[0].get("addresses", [""])[0] if outputs else ""
            
            tx_data = {
                "hash": str(tx.get("hash", "")),
                "from_address": str(from_addr),
                "to_address": str(to_addr),
                "amount": safe_convert(tx.get("total", 0), float) / 100000000,  # Convert satoshis to BTC
                "fee": safe_convert(tx.get("fees", 0), float) / 100000000,  # Convert satoshis to BTC
                "timestamp": str(tx.get("received", "")),
                "confirmations": safe_convert(tx.get("confirmations", 0), int),
                "source": "blockcypher",
                "inputs": len(inputs),
                "outputs": len(outputs)
            }
            
            # Calculate risk score
            risk_level, risk_score, indicators = risk_engine.calculate_risk_score(tx_data)
            tx_data["risk_level"] = risk_level
            tx_data["risk_score"] = risk_score
            tx_data["indicators"] = indicators
            
            transactions.append(tx_data)
        
        return transactions
    except Exception as e:
        api_stats["blockcypher"]["error"] += 1
        logger.error(f"BlockCypher API fetch error: {e}")
        return []

async def fetch_blockchain_info_transactions() -> List[dict]:
    """Fetch transactions from Blockchain.info API"""
    if not BLOCKCHAIN_APIS["blockchain_info"]["enabled"]:
        return []
    
    try:
        url = BLOCKCHAIN_APIS["blockchain_info"]["url"]
        data = await fetch_api_data(url, BLOCKCHAIN_APIS["blockchain_info"]["headers"])
        
        if not data:
            return []
            
        api_stats["blockchain_info"]["success"] += 1
        transactions = []
        
        for tx in data.get("txs", [])[:10]:  # Limit to 10 transactions
            # Convert Blockchain.info format to our standard
            inputs = tx.get("inputs", [])
            outputs = tx.get("out", [])
            
            # Get first input and output addresses
            from_addr = ""
            to_addr = ""
            
            if inputs and len(inputs) > 0:
                prev_out = inputs[0].get("prev_out", {})
                from_addr = prev_out.get("addr", "")
            
            if outputs and len(outputs) > 0:
                out = outputs[0]
                to_addr = out.get("addr", "")
            
            tx_data = {
                "hash": str(tx.get("hash", "")),
                "from_address": str(from_addr),
                "to_address": str(to_addr),
                "amount": sum(safe_convert(out.get("value", 0), float) for out in outputs) / 100000000,  # Convert satoshis to BTC
                "fee": safe_convert(tx.get("fee", 0), float) / 100000000,  # Convert satoshis to BTC
                "timestamp": datetime.fromtimestamp(safe_convert(tx.get("time", 0), float)).isoformat() if tx.get("time") else "",
                "confirmations": safe_convert(tx.get("confirmations", 0), int),
                "source": "blockchain.info",
                "inputs": len(inputs),
                "outputs": len(outputs)
            }
            
            # Calculate risk score
            risk_level, risk_score, indicators = risk_engine.calculate_risk_score(tx_data)
            tx_data["risk_level"] = risk_level
            tx_data["risk_score"] = risk_score
            tx_data["indicators"] = indicators
            
            transactions.append(tx_data)
        
        return transactions
    except Exception as e:
        api_stats["blockchain_info"]["error"] += 1
        logger.error(f"Blockchain.info API fetch error: {e}")
        return []

async def fetch_mempool_space_transactions() -> List[dict]:
    """Fetch transactions from Mempool.space API"""
    if not BLOCKCHAIN_APIS["mempool_space"]["enabled"]:
        return []
    
    try:
        url = BLOCKCHAIN_APIS["mempool_space"]["url"]
        data = await fetch_api_data(url, BLOCKCHAIN_APIS["mempool_space"]["headers"])
        
        if not data:
            return []
            
        api_stats["mempool_space"]["success"] += 1
        transactions = []
        
        for tx in data[:10]:  # Limit to 10 transactions
            # Convert Mempool.space format to our standard
            inputs = tx.get("vin", [])
            outputs = tx.get("vout", [])
            
            # Get first input and output addresses
            from_addr = ""
            to_addr = ""
            
            if inputs and len(inputs) > 0:
                prev_out = inputs[0].get("prev_out", {})
                from_addr = prev_out.get("scriptpubkey_address", "")
            
            if outputs and len(outputs) > 0:
                to_addr = outputs[0].get("scriptpubkey_address", "")
            
            tx_data = {
                "hash": str(tx.get("txid", "")),
                "from_address": str(from_addr),
                "to_address": str(to_addr),
                "amount": sum(safe_convert(vout.get("value", 0), float) for vout in outputs) / 100000000,  # Convert satoshis to BTC
                "fee": safe_convert(tx.get("fee", 0), float) / 100000000,  # Convert satoshis to BTC
                "timestamp": datetime.fromtimestamp(safe_convert(tx.get("firstSeen", 0), float)).isoformat() if tx.get("firstSeen") else "",
                "confirmations": safe_convert(tx.get("confirmations", 0), int),
                "source": "mempool.space",
                "inputs": len(inputs),
                "outputs": len(outputs)
            }
            
            # Calculate risk score
            risk_level, risk_score, indicators = risk_engine.calculate_risk_score(tx_data)
            tx_data["risk_level"] = risk_level
            tx_data["risk_score"] = risk_score
            tx_data["indicators"] = indicators
            
            transactions.append(tx_data)
        
        return transactions
    except Exception as e:
        api_stats["mempool_space"]["error"] += 1
        logger.error(f"Mempool.space API fetch error: {e}")
        return []

def analyze_wallet(wallet_address: str) -> WalletAnalysis:
    """Analyze a wallet for suspicious activity"""
    # Get transactions for this wallet
    wallet_transactions = []
    for tx in transactions_db.values():
        if tx.from_address == wallet_address or tx.to_address == wallet_address:
            wallet_transactions.append(tx)
    
    # Calculate wallet risk score
    wallet_risk_score = sum(tx.risk_score for tx in wallet_transactions) / len(wallet_transactions) if wallet_transactions else 0
    
    # Determine risk level
    if wallet_risk_score >= 70:
        risk_level = 'high'
    elif wallet_risk_score >= 40:
        risk_level = 'medium'
    else:
        risk_level = 'low'
    
    # Generate analysis report
    analysis_report = f"""
    Wallet Analysis Report for: {wallet_address}
    
    Risk Level: {risk_level.upper()}
    Risk Score: {wallet_risk_score:.1f}/100
    
    Transaction Summary:
    - Total Transactions: {len(wallet_transactions)}
    - High Risk Transactions: {len([tx for tx in wallet_transactions if tx.risk_level == 'high'])}
    - Medium Risk Transactions: {len([tx for tx in wallet_transactions if tx.risk_level == 'medium'])}
    
    Analysis Notes:
    - This wallet shows {risk_level} risk level based on transaction patterns
    - {len(wallet_transactions)} transactions analyzed
    - Most transactions show {risk_level} risk patterns
    """
    
    # Get associated addresses
    associated_addresses = []
    for tx in wallet_transactions:
        if tx.from_address != wallet_address:
            associated_addresses.append(tx.from_address)
        if tx.to_address != wallet_address:
            associated_addresses.append(tx.to_address)
    
    # Deduplicate associated addresses
    associated_addresses = list(set(associated_addresses))
    
    return WalletAnalysis(
        wallet_address=wallet_address,
        risk_score=int(wallet_risk_score),
        risk_level=risk_level,
        cluster_id=None,
        transactions=wallet_transactions,
        analysis_report=analysis_report.strip(),
        associated_addresses=associated_addresses,
        transaction_history=[{
            "timestamp": tx.timestamp,
            "amount": tx.amount,
            "direction": "sent" if tx.from_address == wallet_address else "received",
            "counterparty": tx.from_address if tx.from_address != wallet_address else tx.to_address,
            "risk_level": tx.risk_level
        } for tx in wallet_transactions],
        risk_factors=[]
    )

def detect_clusters(transactions: List[Transaction]) -> List[Cluster]:
    """Detect clusters of related wallets"""
    # Build a graph of wallet relationships
    G = nx.Graph()
    
    # Add nodes and edges
    for tx in transactions:
        if tx.from_address and tx.to_address:
            G.add_edge(tx.from_address, tx.to_address)
    
    # Find communities/clusters
    clusters = []
    communities = list(nx.connected_components(G))
    
    for i, community in enumerate(communities):
        if len(community) > 1:  # Only consider clusters with more than one wallet
            # Calculate cluster statistics
            cluster_transactions = [tx for tx in transactions 
                                  if tx.from_address in community or tx.to_address in community]
            
            highest_risk = max(tx.risk_score for tx in cluster_transactions) if cluster_transactions else 0
            
            # Determine risk level
            if highest_risk >= 70:
                risk_level = 'high'
            elif highest_risk >= 40:
                risk_level = 'medium'
            else:
                risk_level = 'low'
            
            # Generate cluster report
            cluster_report = f"""
            Cluster Analysis Report
            
            Cluster ID: {i+1}
            Wallets in Cluster: {len(community)}
            Transactions: {len(cluster_transactions)}
            Highest Risk Score: {highest_risk}
            Risk Level: {risk_level.upper()}
            
            Analysis:
            - This cluster contains {len(community)} wallets
            - Detected {len(cluster_transactions)} transactions
            - Highest risk observed: {highest_risk} points
            - Pattern suggests coordinated activity
            """
            
            clusters.append(Cluster(
                id=str(i+1),
                wallet_addresses=list(community),
                transaction_count=len(cluster_transactions),
                highest_risk=highest_risk,
                risk_level=risk_level,
                analysis_report=cluster_report.strip(),
                cluster_type="general",
                suspicious_patterns=[],
                first_seen=min(tx.timestamp for tx in cluster_transactions) if cluster_transactions else "",
                last_seen=max(tx.timestamp for tx in cluster_transactions) if cluster_transactions else ""
            ))
    
    return clusters

@app.get("/")
async def root():
    return {
        "message": "Breaking the Chain - Bitcoin Transaction Monitor",
        "version": "1.0.0",
        "status": "running"
    }

@app.get("/api/stats")
async def get_system_stats():
    """Get system statistics"""
    return {
        "active_apis": sum(1 for api in BLOCKCHAIN_APIS.values() if api["enabled"]),
        "total_transactions": len(transactions_db),
        "total_risk_scores": len(risk_scores_db),
        "total_clusters": len(clusters_db),
        "api_stats": dict(api_stats),
        "timestamp": datetime.now(timezone.utc).isoformat()
    }

@app.post("/api/analyze")
async def analyze_transaction(request: AnalysisRequest):
    """Analyze a transaction or wallet for suspicious activity"""
    try:
        # If wallet address provided, analyze wallet
        if request.wallet_address:
            analysis = analyze_wallet(request.wallet_address)
            return analysis
        
        # If transaction hash provided, analyze transaction
        if request.transaction_hash:
            tx = transactions_db.get(request.transaction_hash)
            if tx:
                return {
                    "transaction": tx,
                    "analysis": f"Transaction {tx.hash} analyzed with risk level: {tx.risk_level}"
                }
            else:
                raise HTTPException(status_code=404, detail="Transaction not found")
                
        raise HTTPException(status_code=400, detail="Provide either wallet_address or transaction_hash")
        
    except Exception as e:
        logger.error(f"Analysis error: {e}")
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """WebSocket endpoint for real-time updates"""
    await websocket.accept()
    
    try:
        while True:
            # Send system stats periodically
            stats = await get_system_stats()
            await websocket.send_json({
                "type": "system_stats",
                "data": stats
            })
            
            # Sleep for 5 seconds before next update
            await asyncio.sleep(5)
            
    except asyncio.CancelledError:
        logger.info("WebSocket connection cancelled")
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
    finally:
        try:
            await websocket.close()
        except:
            pass

@app.get("/api/transactions")
async def get_transactions(limit: int = 50, offset: int = 0):
    """Get recent transactions"""
    # Convert to list of Transaction objects
    tx_list = list(transactions_db.values())[offset:offset+limit]
    return {
        "transactions": tx_list,
        "total": len(transactions_db),
        "limit": limit,
        "offset": offset
    }

@app.get("/api/risk-scores")
async def get_risk_scores(limit: int = 50, offset: int = 0):
    """Get risk scores for wallets"""
    # Convert to list of risk score objects
    risk_list = list(risk_scores_db.values())[offset:offset+limit]
    return {
        "risk_scores": risk_list,
        "total": len(risk_scores_db),
        "limit": limit,
        "offset": offset
    }

@app.get("/api/clusters")
async def get_clusters(limit: int = 50, offset: int = 0):
    """Get detected clusters"""
    # Convert to list of cluster objects
    cluster_list = list(clusters_db.values())[offset:offset+limit]
    return {
        "clusters": cluster_list,
        "total": len(clusters_db),
        "limit": limit,
        "offset": offset
    }

@app.get("/api/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "apis": {name: api["enabled"] for name, api in BLOCKCHAIN_APIS.items()}
    }

# Background task to fetch and process transactions
async def transaction_fetcher():
    """Background task to fetch transactions from APIs"""
    while True:
        try:
            # Fetch from all enabled APIs
            tasks = [
                fetch_blockcypher_transactions(),
                fetch_blockchain_info_transactions(),
                fetch_mempool_space_transactions()
            ]
            
            # Execute tasks in parallel
            results = await asyncio.gather(*tasks, return_exceptions=True)
            
            # Process results
            for result in results:
                if isinstance(result, Exception):
                    logger.error(f"API fetch error: {result}")
                    continue
                
                # Add new transactions to database
                for tx_data in result:
                    # Create Transaction object
                    try:
                        # Ensure all required fields are present and properly typed
                        tx_data["hash"] = str(tx_data.get("hash", ""))
                        tx_data["from_address"] = str(tx_data.get("from_address", ""))
                        tx_data["to_address"] = str(tx_data.get("to_address", ""))
                        tx_data["amount"] = float(tx_data.get("amount", 0))
                        tx_data["fee"] = float(tx_data.get("fee", 0))
                        tx_data["timestamp"] = str(tx_data.get("timestamp", ""))
                        tx_data["confirmations"] = int(tx_data.get("confirmations", 0))
                        tx_data["source"] = str(tx_data.get("source", ""))
                        tx_data["inputs"] = int(tx_data.get("inputs", 0))
                        tx_data["outputs"] = int(tx_data.get("outputs", 0))
                        
                        tx_obj = Transaction(**tx_data)
                        
                        # Add to transactions database
                        transactions_db[tx_obj.hash] = tx_obj
                        
                        # Update risk scores database
                        if tx_obj.from_address:
                            risk_scores_db[tx_obj.from_address] = {
                                "wallet": tx_obj.from_address,
                                "score": tx_obj.risk_score,
                                "last_updated": datetime.now(timezone.utc).isoformat(),
                                "type": "sender"
                            }
                        
                        if tx_obj.to_address:
                            risk_scores_db[tx_obj.to_address] = {
                                "wallet": tx_obj.to_address,
                                "score": tx_obj.risk_score,
                                "last_updated": datetime.now(timezone.utc).isoformat(),
                                "type": "receiver"
                            }
                    except Exception as e:
                        logger.error(f"Error creating Transaction object: {e}")
                        continue
            
            # Detect clusters periodically
            if len(transactions_db) > 0:
                tx_list = list(transactions_db.values())
                clusters = detect_clusters(tx_list)
                
                # Add clusters to database
                for cluster in clusters:
                    clusters_db[cluster.id] = cluster
            
            # Wait 10 seconds before next fetch
            await asyncio.sleep(10)
            
        except Exception as e:
            logger.error(f"Transaction fetcher error: {e}")
            await asyncio.sleep(30)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)