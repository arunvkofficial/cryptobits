import React, { useState, useEffect, useRef } from 'react';

const App = () => {
  const [transactions, setTransactions] = useState([]);
  const [riskScores, setRiskScores] = useState([]);
  const [clusters, setClusters] = useState([]);
  const [systemStats, setSystemStats] = useState({});
  const [selectedWallet, setSelectedWallet] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const wsRef = useRef(null);
  const pollingInterval = useRef(null);

  // Initialize WebSocket connection
  useEffect(() => {
    const connectWebSocket = () => {
      try {
        const ws = new WebSocket('ws://localhost:8000/ws');
        wsRef.current = ws;
        
        ws.onopen = () => {
          setConnectionStatus('connected');
          console.log('Connected to Bitcoin monitor');
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === 'system_stats') {
              setSystemStats(data.data);
            }
          } catch (e) {
            console.error('Message parsing error:', e);
          }
        };

        ws.onerror = (error) => {
          setConnectionStatus('error');
          console.error('WebSocket error:', error);
        };

        ws.onclose = () => {
          setConnectionStatus('disconnected');
          console.log('WebSocket connection closed');
          // Attempt to reconnect
          setTimeout(connectWebSocket, 5000);
        };
      } catch (e) {
        setConnectionStatus('error');
        console.error('Connection error:', e);
      }
    };

    connectWebSocket();
    
    // Fetch initial data
    const fetchData = async () => {
      try {
        setIsLoading(true);
        const [txResponse, riskResponse, clusterResponse, statsResponse] = await Promise.all([
          fetch('http://localhost:8000/api/transactions'),
          fetch('http://localhost:8000/api/risk-scores'),
          fetch('http://localhost:8000/api/clusters'),
          fetch('http://localhost:8000/api/stats')
        ]);
        
        const [txData, riskData, clusterData, statsData] = await Promise.all([
          txResponse.json(),
          riskResponse.json(),
          clusterResponse.json(),
          statsResponse.json()
        ]);
        
        setTransactions(txData.transactions);
        setRiskScores(riskData.risk_scores);
        setClusters(clusterData.clusters);
        setSystemStats(statsData);
        setIsLoading(false);
      } catch (error) {
        console.error('Error fetching data:', error);
        setIsLoading(false);
      }
    };
    
    fetchData();
    
    // Set up polling for updates
    pollingInterval.current = setInterval(fetchData, 10000);
    
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
      if (pollingInterval.current) {
        clearInterval(pollingInterval.current);
      }
    };
  }, []);

  // Filter transactions based on search term
  const filteredTransactions = transactions.filter(tx => 
    tx.hash.toLowerCase().includes(searchTerm.toLowerCase()) || 
    tx.from_address.toLowerCase().includes(searchTerm.toLowerCase()) ||
    tx.to_address.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Risk level colors
  const getRiskColor = (level) => {
    switch(level) {
      case 'high': return '#dc3545';
      case 'medium': return '#ffc107';
      case 'low': return '#28a745';
      default: return '#6c757d';
    }
  };

  // Format amount with proper decimal places
  const formatAmount = (amount) => {
    if (amount >= 1) {
      return amount.toFixed(4);
    }
    return amount.toFixed(8);
  };

  // Render risk indicators
  const renderRiskIndicators = (indicators) => {
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '5px' }}>
        {indicators.slice(0, 3).map((indicator, idx) => (
          <span 
            key={idx} 
            style={{
              backgroundColor: '#e9ecef',
              color: '#495057',
              padding: '2px 6px',
              borderRadius: '4px',
              fontSize: '10px'
            }}
          >
            {indicator}
          </span>
        ))}
        {indicators.length > 3 && (
          <span style={{ color: '#6c757d', fontSize: '10px' }}>
            +{indicators.length - 3} more
          </span>
        )}
      </div>
    );
  };

  // Render network graph visualization
  const renderNetworkGraph = () => {
    return (
      <div style={{ 
        backgroundColor: '#f8f9fa', 
        borderRadius: '10px', 
        padding: '20px',
        height: '500px',
        position: 'relative',
        overflow: 'hidden'
      }}>
        <div style={{ 
          position: 'absolute', 
          top: 0, 
          left: 0, 
          width: '100%', 
          height: '100%',
          backgroundImage: `
            radial-gradient(circle at 10% 20%, rgba(100, 100, 255, 0.05) 0%, transparent 20%),
            radial-gradient(circle at 90% 80%, rgba(255, 100, 100, 0.05) 0%, transparent 20%)
          `,
          pointerEvents: 'none'
        }}></div>
        
        <div style={{ 
          position: 'relative', 
          zIndex: 1,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          height: '100%'
        }}>
          <div style={{ 
            position: 'relative',
            width: '100%',
            height: '100%',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center'
          }}>
            {/* Simplified network visualization */}
            <div style={{ 
              display: 'flex', 
              flexDirection: 'column', 
              alignItems: 'center',
              gap: '30px'
            }}>
              <div style={{ 
                width: '120px', 
                height: '120px', 
                borderRadius: '50%', 
                backgroundColor: '#007bff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                fontWeight: 'bold',
                boxShadow: '0 4px 12px rgba(0,123,255,0.3)'
              }}>
                Wallet A
              </div>
              
              <div style={{ 
                width: '120px', 
                height: '120px', 
                borderRadius: '50%', 
                backgroundColor: '#dc3545',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                fontWeight: 'bold',
                boxShadow: '0 4px 12px rgba(220,53,69,0.3)'
              }}>
                Wallet B
              </div>
              
              <div style={{ 
                width: '120px', 
                height: '120px', 
                borderRadius: '50%', 
                backgroundColor: '#ffc107',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                fontWeight: 'bold',
                boxShadow: '0 4px 12px rgba(255,193,7,0.3)'
              }}>
                Wallet C
              </div>
            </div>
            
            {/* Connection lines */}
            <div style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              width: '200px',
              height: '2px',
              backgroundColor: '#007bff',
              transform: 'translate(-50%, -50%) rotate(30deg)',
              zIndex: 0
            }}></div>
            
            <div style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              width: '200px',
              height: '2px',
              backgroundColor: '#dc3545',
              transform: 'translate(-50%, -50%) rotate(-30deg)',
              zIndex: 0
            }}></div>
          </div>
        </div>
        
        <div style={{ 
          position: 'absolute', 
          bottom: '10px', 
          left: '10px',
          backgroundColor: 'rgba(255, 255, 255, 0.8)',
          padding: '8px 12px',
          borderRadius: '8px',
          fontSize: '12px',
          fontWeight: '500'
        }}>
          Network Visualization
        </div>
      </div>
    );
  };

  return (
    <div style={{ 
      fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
      backgroundColor: '#f5f7fa',
      color: '#333',
      minHeight: '100vh',
      padding: '20px'
    }}>
      <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
        {/* Header */}
        <header style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '20px 0',
          borderBottom: '1px solid #e0e0e0',
          marginBottom: '30px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
            <div style={{ 
              backgroundColor: '#007bff', 
              width: '60px', 
              height: '60px', 
              borderRadius: '50%', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(0, 123, 255, 0.3)',
              position: 'relative'
            }}>
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="30" height="30" fill="white">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z"/>
              </svg>
            </div>
            <div>
              <h1 style={{ fontSize: '32px', fontWeight: '700', margin: 0, color: '#007bff' }}>
                Breaking the Chain
              </h1>
              <p style={{ color: '#666', margin: '5px 0 0 0', fontSize: '16px' }}>
                Cyber Police Bitcoin & Ethereum Transaction Monitor
              </p>
            </div>
          </div>
          
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '15px',
            backgroundColor: '#ffffff',
            padding: '12px 20px',
            borderRadius: '12px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.05)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ 
                width: '10px', 
                height: '10px', 
                backgroundColor: connectionStatus === 'connected' ? '#28a745' : connectionStatus === 'error' ? '#dc3545' : '#ffc107', 
                borderRadius: '50%' 
              }}></div>
              <span style={{ 
                color: connectionStatus === 'connected' ? '#28a745' : connectionStatus === 'error' ? '#dc3545' : '#ffc107',
                fontWeight: '500'
              }}>
                {connectionStatus === 'connected' ? 'Connected' : connectionStatus === 'error' ? 'Error' : 'Connecting...'}
              </span>
            </div>
            <div style={{ 
              backgroundColor: '#e9ecef', 
              padding: '5px 12px', 
              borderRadius: '8px',
              fontSize: '14px'
            }}>
              {systemStats.total_transactions || 0} transactions
            </div>
          </div>
        </header>

        {/* Navigation Tabs */}
        <div style={{ 
          display: 'flex', 
          gap: '10px',
          marginBottom: '25px',
          borderBottom: '1px solid #e0e0e0'
        }}>
          <button 
            onClick={() => setActiveTab('dashboard')}
            style={{
              padding: '14px 24px',
              backgroundColor: activeTab === 'dashboard' ? '#007bff' : '#ffffff',
              color: activeTab === 'dashboard' ? '#ffffff' : '#333',
              border: '1px solid #e0e0e0',
              borderRadius: '8px 8px 0 0',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              transition: 'all 0.2s'
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
              <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z"/>
            </svg>
            Dashboard
          </button>
          <button 
            onClick={() => setActiveTab('transactions')}
            style={{
              padding: '14px 24px',
              backgroundColor: activeTab === 'transactions' ? '#007bff' : '#ffffff',
              color: activeTab === 'transactions' ? '#ffffff' : '#333',
              border: '1px solid #e0e0e0',
              borderRadius: '8px 8px 0 0',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              transition: 'all 0.2s'
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
              <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z"/>
            </svg>
            Transactions
          </button>
          <button 
            onClick={() => setActiveTab('analysis')}
            style={{
              padding: '14px 24px',
              backgroundColor: activeTab === 'analysis' ? '#007bff' : '#ffffff',
              color: activeTab === 'analysis' ? '#ffffff' : '#333',
              border: '1px solid #e0e0e0',
              borderRadius: '8px 8px 0 0',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              transition: 'all 0.2s'
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
              <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z"/>
            </svg>
            Analysis
          </button>
          <button 
            onClick={() => setActiveTab('network')}
            style={{
              padding: '14px 24px',
              backgroundColor: activeTab === 'network' ? '#007bff' : '#ffffff',
              color: activeTab === 'network' ? '#ffffff' : '#333',
              border: '1px solid #e0e0e0',
              borderRadius: '8px 8px 0 0',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              transition: 'all 0.2s'
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z"/>
            </svg>
            Network
          </button>
          <button 
            onClick={() => setActiveTab('risk')}
            style={{
              padding: '14px 24px',
              backgroundColor: activeTab === 'risk' ? '#007bff' : '#ffffff',
              color: activeTab === 'risk' ? '#ffffff' : '#333',
              border: '1px solid #e0e0e0',
              borderRadius: '8px 8px 0 0',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              transition: 'all 0.2s'
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z"/>
            </svg>
            Risk Scores
          </button>
          <button 
            onClick={() => setActiveTab('clusters')}
            style={{
              padding: '14px 24px',
              backgroundColor: activeTab === 'clusters' ? '#007bff' : '#ffffff',
              color: activeTab === 'clusters' ? '#ffffff' : '#333',
              border: '1px solid #e0e0e0',
              borderRadius: '8px 8px 0 0',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              transition: 'all 0.2s'
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z"/>
            </svg>
            Clusters
          </button>
        </div>

        {/* Main Content */}
        {activeTab === 'dashboard' && (
          <div>
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
              gap: '20px',
              marginBottom: '30px'
            }}>
              <div style={{ 
                backgroundColor: '#ffffff',
                padding: '20px',
                borderRadius: '12px',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
                border: '1px solid #e0e0e0'
              }}>
                <h3 style={{ margin: '0 0 15px 0', fontSize: '18px', color: '#333' }}>Total Transactions</h3>
                <div style={{ 
                  fontSize: '32px', 
                  fontWeight: '700',
                  color: '#007bff'
                }}>
                  {systemStats.total_transactions || 0}
                </div>
              </div>
              
              <div style={{ 
                backgroundColor: '#ffffff',
                padding: '20px',
                borderRadius: '12px',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
                border: '1px solid #e0e0e0'
              }}>
                <h3 style={{ margin: '0 0 15px 0', fontSize: '18px', color: '#333' }}>High Risk Alerts</h3>
                <div style={{ 
                  fontSize: '32px', 
                  fontWeight: '700',
                  color: '#dc3545'
                }}>
                  {transactions.filter(tx => tx.risk_level === 'high').length}
                </div>
              </div>
              
              <div style={{ 
                backgroundColor: '#ffffff',
                padding: '20px',
                borderRadius: '12px',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
                border: '1px solid #e0e0e0'
              }}>
                <h3 style={{ margin: '0 0 15px 0', fontSize: '18px', color: '#333' }}>Clusters Detected</h3>
                <div style={{ 
                  fontSize: '32px', 
                  fontWeight: '700',
                  color: '#ffc107'
                }}>
                  {clusters.length}
                </div>
              </div>
              
              <div style={{ 
                backgroundColor: '#ffffff',
                padding: '20px',
                borderRadius: '12px',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
                border: '1px solid #e0e0e0'
              }}>
                <h3 style={{ margin: '0 0 15px 0', fontSize: '18px', color: '#333' }}>Active APIs</h3>
                <div style={{ 
                  fontSize: '32px', 
                  fontWeight: '700',
                  color: '#28a745'
                }}>
                  {systemStats.active_apis || 0}/3
                </div>
              </div>
            </div>
            
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '20px',
              marginBottom: '30px'
            }}>
              <div style={{ 
                backgroundColor: '#ffffff',
                padding: '20px',
                borderRadius: '12px',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
                border: '1px solid #e0e0e0'
              }}>
                <h3 style={{ margin: '0 0 15px 0', fontSize: '20px', color: '#333' }}>Recent High-Risk Transactions</h3>
                <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                  {transactions
                    .filter(tx => tx.risk_level === 'high')
                    .slice(0, 5)
                    .map((tx, idx) => (
                      <div key={idx} style={{ 
                        padding: '10px 0', 
                        borderBottom: '1px solid #e0e0e0',
                        display: 'flex',
                        justifyContent: 'space-between'
                      }}>
                        <div>
                          <div style={{ fontWeight: '600' }}>{tx.from_address.substring(0, 10)}...{tx.from_address.substring(tx.from_address.length - 5)}</div>
                          <div style={{ fontSize: '12px', color: '#666' }}>{tx.amount} BTC</div>
                        </div>
                        <div style={{ 
                          backgroundColor: getRiskColor(tx.risk_level),
                          color: 'white',
                          padding: '4px 8px',
                          borderRadius: '4px',
                          fontSize: '12px'
                        }}>
                          {tx.risk_level.toUpperCase()}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
              
              <div style={{ 
                backgroundColor: '#ffffff',
                padding: '20px',
                borderRadius: '12px',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
                border: '1px solid #e0e0e0'
              }}>
                <h3 style={{ margin: '0 0 15px 0', fontSize: '20px', color: '#333' }}>Top Risk Clusters</h3>
                <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                  {clusters.slice(0, 5).map((cluster, idx) => (
                    <div key={idx} style={{ 
                      padding: '10px 0', 
                      borderBottom: '1px solid #e0e0e0'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <div style={{ fontWeight: '600' }}>Cluster #{cluster.id}</div>
                        <div style={{ 
                          backgroundColor: cluster.highest_risk > 70 ? '#dc3545' : cluster.highest_risk > 40 ? '#ffc107' : '#28a745',
                          color: 'white',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          fontSize: '12px'
                        }}>
                          {cluster.highest_risk} Risk
                        </div>
                      </div>
                      <div style={{ fontSize: '12px', color: '#666', marginTop: '5px' }}>
                        {cluster.transaction_count} transactions
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'transactions' && (
          <div>
            <div style={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center',
              marginBottom: '25px',
              gap: '15px'
            }}>
              <div style={{ 
                flex: 1, 
                position: 'relative',
                maxWidth: '400px'
              }}>
                <div style={{ 
                  position: 'absolute', 
                  left: '12px', 
                  top: '12px',
                  color: '#999'
                }}>
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                    <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3C5.91 3 3 5.91 3 9.5 3 13.09 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5 5 7.01 7.01 5 9.5 5c2.49 0 4.5 2.01 4.5 4.5 0 2.49-2.01 4.5-4.5 4.5z"/>
                  </svg>
                </div>
                <input
                  type="text"
                  placeholder="Search transactions..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '12px 12px 12px 40px',
                    backgroundColor: '#ffffff',
                    border: '1px solid #e0e0e0',
                    borderRadius: '8px',
                    color: '#333',
                    fontSize: '16px',
                    boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.05)'
                  }}
                />
              </div>
            </div>
            
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))',
              gap: '20px',
              marginBottom: '30px'
            }}>
              {isLoading ? (
                <div style={{ 
                  gridColumn: '1 / -1', 
                  textAlign: 'center', 
                  padding: '40px',
                  backgroundColor: '#ffffff',
                  borderRadius: '12px',
                  border: '1px solid #e0e0e0',
                  boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)'
                }}>
                  <div style={{ fontSize: '24px', marginBottom: '15px' }}>🔄</div>
                  <h3 style={{ margin: '0 0 10px 0', fontSize: '20px', color: '#333' }}>
                    Loading Transactions...
                  </h3>
                  <p style={{ color: '#666', margin: '0' }}>
                    Fetching real-time data from blockchain APIs
                  </p>
                </div>
              ) : filteredTransactions.length === 0 ? (
                <div style={{ 
                  gridColumn: '1 / -1', 
                  textAlign: 'center', 
                  padding: '40px',
                  backgroundColor: '#ffffff',
                  borderRadius: '12px',
                  border: '1px solid #e0e0e0',
                  boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)'
                }}>
                  <div style={{ fontSize: '48px', marginBottom: '15px', color: '#007bff' }}>₿</div>
                  <h3 style={{ margin: '0 0 10px 0', fontSize: '20px', color: '#333' }}>
                    No transactions found
                  </h3>
                  <p style={{ color: '#666', margin: '0' }}>
                    {searchTerm ? 'No matching transactions' : 'Waiting for Bitcoin transactions...'}
                  </p>
                </div>
              ) : (
                filteredTransactions.map((tx, index) => (
                  <div 
                    key={tx.hash} 
                    style={{
                      backgroundColor: '#ffffff',
                      borderRadius: '12px',
                      padding: '20px',
                      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)',
                      border: '1px solid #e0e0e0',
                      transition: 'all 0.3s ease',
                      position: 'relative'
                    }}
                    onMouseEnter={(e) => {
                      e.target.style.transform = 'translateY(-5px)';
                      e.target.style.boxShadow = '0 10px 20px rgba(0, 0, 0, 0.1)';
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.transform = 'translateY(0)';
                      e.target.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.05)';
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px' }}>
                      <div>
                        <div style={{ 
                          fontFamily: 'monospace', 
                          fontSize: '13px', 
                          wordBreak: 'break-all',
                          color: '#666',
                          marginBottom: '8px'
                        }}>
                          <strong>TXID:</strong> {tx.hash.substring(0, 25)}...
                        </div>
                      </div>
                      <div style={{ 
                        backgroundColor: getRiskColor(tx.risk_level),
                        color: 'white',
                        padding: '4px 10px',
                        borderRadius: '20px',
                        fontSize: '12px',
                        fontWeight: '600'
                      }}>
                        {tx.risk_level.toUpperCase()}
                      </div>
                    </div>
                    
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px' }}>
                      <div>
                        <strong>Amount:</strong>
                        <div style={{ 
                          fontSize: '22px', 
                          fontWeight: '700', 
                          color: tx.amount > 1 ? '#dc3545' : '#28a745'
                        }}>
                          {formatAmount(tx.amount)} BTC
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '14px', color: '#666' }}>
                          {new Date(tx.timestamp).toLocaleTimeString()}
                        </div>
                      </div>
                    </div>
                    
                    <div style={{ 
                      display: 'grid', 
                      gridTemplateColumns: '1fr 1fr', 
                      gap: '10px',
                      fontSize: '14px',
                      borderTop: '1px solid #e0e0e0',
                      paddingTop: '15px'
                    }}>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ color: '#666' }}>Fee:</span>
                        <span>{(tx.fee / 100000000).toFixed(6)} BTC</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ color: '#666' }}>Size:</span>
                        <span>{tx.size || tx.inputs + tx.outputs} bytes</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ color: '#666' }}>Inputs:</span>
                        <span>{tx.inputs || 'N/A'}</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ color: '#666' }}>Outputs:</span>
                        <span>{tx.outputs || 'N/A'}</span>
                      </div>
                    </div>
                    
                    {tx.indicators.length > 0 && (
                      <div style={{ 
                        marginTop: '15px', 
                        padding: '8px', 
                        backgroundColor: '#e9f7fe',
                        borderRadius: '8px',
                        fontSize: '14px',
                        color: '#007bff',
                        border: '1px solid #b3e5fc'
                      }}>
                        <strong>Indicators:</strong> {tx.indicators.join(', ')}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'analysis' && (
          <div>
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '20px',
              marginBottom: '30px'
            }}>
              <div style={{ 
                backgroundColor: '#ffffff',
                padding: '20px',
                borderRadius: '12px',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
                border: '1px solid #e0e0e0'
              }}>
                <h3 style={{ margin: '0 0 15px 0', fontSize: '20px', color: '#333' }}>Risk Analysis Summary</h3>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: '#dc3545' }}>
                      {transactions.filter(tx => tx.risk_level === 'high').length}
                    </div>
                    <div>High Risk Transactions</div>
                  </div>
                  <div style={{ 
                    width: '80px', 
                    height: '80px', 
                    borderRadius: '50%', 
                    backgroundColor: '#dc3545',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    fontWeight: '700'
                  }}>
                    {Math.round(transactions.filter(tx => tx.risk_level === 'high').length / 
                      (transactions.length || 1) * 100)}%
                  </div>
                </div>
              </div>
              
              <div style={{ 
                backgroundColor: '#ffffff',
                padding: '20px',
                borderRadius: '12px',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
                border: '1px solid #e0e0e0'
              }}>
                <h3 style={{ margin: '0 0 15px 0', fontSize: '20px', color: '#333' }}>Detection Patterns</h3>
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-around',
                  alignItems: 'center',
                  textAlign: 'center'
                }}>
                  <div>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: '#ffc107' }}>
                      {transactions.filter(tx => tx.indicators.includes('Complex input structure')).length}
                    </div>
                    <div>Complex Inputs</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: '#28a745' }}>
                      {transactions.filter(tx => tx.indicators.includes('Many outputs')).length}
                    </div>
                    <div>Many Outputs</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: '#007bff' }}>
                      {transactions.filter(tx => tx.indicators.includes('Low transaction fee')).length}
                    </div>
                    <div>Low Fees</div>
                  </div>
                </div>
              </div>
              
              <div style={{ 
                backgroundColor: '#ffffff',
                padding: '20px',
                borderRadius: '12px',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
                border: '1px solid #e0e0e0'
              }}>
                <h3 style={{ margin: '0 0 15px 0', fontSize: '20px', color: '#333' }}>Risk Distribution</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <div style={{ width: '100px', color: '#28a745' }}>Low Risk</div>
                    <div style={{ 
                      flexGrow: 1, 
                      height: '10px', 
                      backgroundColor: '#e9ecef',
                      borderRadius: '5px',
                      overflow: 'hidden'
                    }}>
                      <div 
                        style={{ 
                          width: `${(transactions.filter(tx => tx.risk_level === 'low').length / transactions.length * 100) || 0}%`, 
                          height: '100%', 
                          backgroundColor: '#28a745' 
                        }}
                      ></div>
                    </div>
                    <div style={{ width: '40px', textAlign: 'right' }}>
                      {Math.round((transactions.filter(tx => tx.risk_level === 'low').length / transactions.length * 100) || 0)}%
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <div style={{ width: '100px', color: '#ffc107' }}>Medium Risk</div>
                    <div style={{ 
                      flexGrow: 1, 
                      height: '10px', 
                      backgroundColor: '#e9ecef',
                      borderRadius: '5px',
                      overflow: 'hidden'
                    }}>
                      <div 
                        style={{ 
                          width: `${(transactions.filter(tx => tx.risk_level === 'medium').length / transactions.length * 100) || 0}%`, 
                          height: '100%', 
                          backgroundColor: '#ffc107' 
                        }}
                      ></div>
                    </div>
                    <div style={{ width: '40px', textAlign: 'right' }}>
                      {Math.round((transactions.filter(tx => tx.risk_level === 'medium').length / transactions.length * 100) || 0)}%
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <div style={{ width: '100px', color: '#dc3545' }}>High Risk</div>
                    <div style={{ 
                      flexGrow: 1, 
                      height: '10px', 
                      backgroundColor: '#e9ecef',
                      borderRadius: '5px',
                      overflow: 'hidden'
                    }}>
                      <div 
                        style={{ 
                          width: `${(transactions.filter(tx => tx.risk_level === 'high').length / transactions.length * 100) || 0}%`, 
                          height: '100%', 
                          backgroundColor: '#dc3545' 
                        }}
                      ></div>
                    </div>
                    <div style={{ width: '40px', textAlign: 'right' }}>
                      {Math.round((transactions.filter(tx => tx.risk_level === 'high').length / transactions.length * 100) || 0)}%
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            <div style={{ 
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              padding: '20px',
              boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
              border: '1px solid #e0e0e0'
            }}>
              <h3 style={{ margin: '0 0 15px 0', fontSize: '20px', color: '#333' }}>Recent Risk Indicators</h3>
              <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                {transactions.slice(0, 10).map((tx, idx) => (
                  <div 
                    key={idx} 
                    style={{ 
                      padding: '15px 0', 
                      borderBottom: '1px solid #e0e0e0',
                      display: 'flex',
                      justifyContent: 'space-between'
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{ 
                          backgroundColor: getRiskColor(tx.risk_level),
                          color: 'white',
                          padding: '4px 10px',
                          borderRadius: '20px',
                          fontSize: '12px',
                          fontWeight: '600'
                        }}>
                          {tx.risk_level.toUpperCase()}
                        </div>
                        <div style={{ fontWeight: '600' }}>
                          {tx.from_address.substring(0, 10)}...{tx.from_address.substring(tx.from_address.length - 5)}
                        </div>
                      </div>
                      <div style={{ 
                        fontSize: '14px', 
                        color: '#666',
                        marginTop: '5px'
                      }}>
                        {tx.indicators.length > 0 ? tx.indicators.join(', ') : 'No specific indicators'}
                      </div>
                    </div>
                    <div style={{ 
                      backgroundColor: '#e9f7fe',
                      color: '#007bff',
                      padding: '5px 10px',
                      borderRadius: '8px',
                      fontSize: '14px',
                      fontWeight: '600'
                    }}>
                      {tx.risk_score}/100
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'network' && (
          <div>
            <div style={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center',
              marginBottom: '25px',
              gap: '15px'
            }}>
              <div>
                <h2 style={{ margin: '0', fontSize: '24px', color: '#333' }}>Transaction Network Visualization</h2>
                <p style={{ color: '#666', margin: '5px 0 0 0' }}>
                  Analyzing relationships between wallets and transactions
                </p>
              </div>
            </div>
            
            {renderNetworkGraph()}
            
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '20px',
              marginTop: '20px'
            }}>
              <div style={{ 
                backgroundColor: '#ffffff',
                padding: '20px',
                borderRadius: '12px',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
                border: '1px solid #e0e0e0'
              }}>
                <h3 style={{ margin: '0 0 15px 0', fontSize: '20px', color: '#333' }}>Cluster Analysis</h3>
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}>
                  <div>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: '#ffc107' }}>
                      {clusters.length}
                    </div>
                    <div>Detected Clusters</div>
                  </div>
                  <div style={{ 
                    width: '80px', 
                    height: '80px', 
                    borderRadius: '50%', 
                    backgroundColor: '#ffc107',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    fontWeight: '700'
                  }}>
                    {clusters.length > 0 
                      ? Math.round(transactions.length / clusters.length) 
                      : 0} avg
                  </div>
                </div>
              </div>
              
              <div style={{ 
                backgroundColor: '#ffffff',
                padding: '20px',
                borderRadius: '12px',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
                border: '1px solid #e0e0e0'
              }}>
                <h3 style={{ margin: '0 0 15px 0', fontSize: '20px', color: '#333' }}>Suspicious Patterns</h3>
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-around',
                  alignItems: 'center',
                  textAlign: 'center'
                }}>
                  <div>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: '#dc3545' }}>
                      {transactions.filter(tx => tx.indicators.includes('High value transfer')).length}
                    </div>
                    <div>High Value</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: '#ffc107' }}>
                      {transactions.filter(tx => tx.indicators.includes('Complex input structure')).length}
                    </div>
                    <div>Complex Inputs</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: '#28a745' }}>
                      {transactions.filter(tx => tx.indicators.includes('Many outputs')).length}
                    </div>
                    <div>Many Outputs</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'risk' && (
          <div>
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '20px',
              marginBottom: '30px'
            }}>
              <div style={{ 
                backgroundColor: '#ffffff',
                padding: '20px',
                borderRadius: '12px',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
                border: '1px solid #e0e0e0'
              }}>
                <h3 style={{ margin: '0 0 15px 0', fontSize: '20px', color: '#333' }}>Risk Score Distribution</h3>
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-around',
                  alignItems: 'center',
                  textAlign: 'center'
                }}>
                  <div>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: '#28a745' }}>
                      {riskScores.filter(r => r.score < 40).length}
                    </div>
                    <div>Low Risk</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: '#ffc107' }}>
                      {riskScores.filter(r => r.score >= 40 && r.score < 70).length}
                    </div>
                    <div>Medium Risk</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: '#dc3545' }}>
                      {riskScores.filter(r => r.score >= 70).length}
                    </div>
                    <div>High Risk</div>
                  </div>
                </div>
              </div>
              
              <div style={{ 
                backgroundColor: '#ffffff',
                padding: '20px',
                borderRadius: '12px',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
                border: '1px solid #e0e0e0'
              }}>
                <h3 style={{ margin: '0 0 15px 0', fontSize: '20px', color: '#333' }}>Top Risk Wallets</h3>
                <div style={{ maxHeight: '250px', overflowY: 'auto' }}>
                  {riskScores
                    .sort((a, b) => b.score - a.score)
                    .slice(0, 5)
                    .map((risk, idx) => (
                      <div 
                        key={idx} 
                        style={{ 
                          padding: '10px 0', 
                          borderBottom: '1px solid #e0e0e0',
                          display: 'flex',
                          justifyContent: 'space-between'
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: '600' }}>
                            {risk.wallet.substring(0, 10)}...{risk.wallet.substring(risk.wallet.length - 5)}
                          </div>
                          <div style={{ fontSize: '12px', color: '#666' }}>
                            {risk.type} • {new Date(risk.last_updated).toLocaleDateString()}
                          </div>
                        </div>
                        <div style={{ 
                          backgroundColor: risk.score > 70 ? '#dc3545' : risk.score > 40 ? '#ffc107' : '#28a745',
                          color: 'white',
                          padding: '4px 10px',
                          borderRadius: '20px',
                          fontSize: '12px'
                        }}>
                          {risk.score}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
            
            <div style={{ 
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              padding: '20px',
              boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
              border: '1px solid #e0e0e0'
            }}>
              <h3 style={{ margin: '0 0 15px 0', fontSize: '20px', color: '#333' }}>Risk Score Table</h3>
              <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #dee2e6' }}>
                      <th style={{ textAlign: 'left', padding: '10px', fontWeight: '600' }}>Wallet Address</th>
                      <th style={{ textAlign: 'left', padding: '10px', fontWeight: '600' }}>Risk Score</th>
                      <th style={{ textAlign: 'left', padding: '10px', fontWeight: '600' }}>Last Updated</th>
                      <th style={{ textAlign: 'left', padding: '10px', fontWeight: '600' }}>Type</th>
                    </tr>
                  </thead>
                  <tbody>
                    {riskScores.slice(0, 10).map((risk, idx) => (
                      <tr key={idx} style={{ 
                        borderBottom: '1px solid #e9ecef',
                        '&:hover': { backgroundColor: '#e9ecef' }
                      }}>
                        <td style={{ padding: '10px', fontFamily: 'monospace', fontSize: '12px' }}>
                          {risk.wallet.substring(0, 10)}...{risk.wallet.substring(risk.wallet.length - 5)}
                        </td>
                        <td style={{ padding: '10px' }}>
                          <div style={{ display: 'flex', alignItems: 'center' }}>
                            <div style={{ 
                              width: '100px', 
                              height: '8px', 
                              backgroundColor: '#e9ecef', 
                              borderRadius: '4px',
                              marginRight: '10px',
                              overflow: 'hidden'
                            }}>
                              <div 
                                style={{ 
                                  width: `${risk.score}%`, 
                                  height: '100%', 
                                  backgroundColor: risk.score > 70 ? '#dc3545' : risk.score > 40 ? '#ffc107' : '#28a745',
                                  borderRadius: '4px'
                                }}
                              ></div>
                            </div>
                            <span>{risk.score}</span>
                          </div>
                        </td>
                        <td style={{ padding: '10px', fontSize: '12px' }}>
                          {new Date(risk.last_updated).toLocaleTimeString()}
                        </td>
                        <td style={{ padding: '10px' }}>
                          <span style={{ 
                            backgroundColor: risk.type === 'sender' ? '#007bff' : '#28a745',
                            color: 'white',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '10px'
                          }}>
                            {risk.type}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'clusters' && (
          <div>
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '20px',
              marginBottom: '30px'
            }}>
              <div style={{ 
                backgroundColor: '#ffffff',
                padding: '20px',
                borderRadius: '12px',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
                border: '1px solid #e0e0e0'
              }}>
                <h3 style={{ margin: '0 0 15px 0', fontSize: '20px', color: '#333' }}>Cluster Statistics</h3>
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-around',
                  alignItems: 'center',
                  textAlign: 'center'
                }}>
                  <div>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: '#ffc107' }}>
                      {clusters.length}
                    </div>
                    <div>Total Clusters</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: '#dc3545' }}>
                      {clusters.filter(c => c.highest_risk > 70).length}
                    </div>
                    <div>High Risk Clusters</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: '#28a745' }}>
                      {clusters.filter(c => c.highest_risk < 40).length}
                    </div>
                    <div>Low Risk Clusters</div>
                  </div>
                </div>
              </div>
              
              <div style={{ 
                backgroundColor: '#ffffff',
                padding: '20px',
                borderRadius: '12px',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
                border: '1px solid #e0e0e0'
              }}>
                <h3 style={{ margin: '0 0 15px 0', fontSize: '20px', color: '#333' }}>Cluster Risk Distribution</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <div style={{ width: '100px', color: '#28a745' }}>Low Risk</div>
                    <div style={{ 
                      flexGrow: 1, 
                      height: '10px', 
                      backgroundColor: '#e9ecef',
                      borderRadius: '5px',
                      overflow: 'hidden'
                    }}>
                      <div 
                        style={{ 
                          width: `${(clusters.filter(c => c.highest_risk < 40).length / clusters.length * 100) || 0}%`, 
                          height: '100%', 
                          backgroundColor: '#28a745' 
                        }}
                      ></div>
                    </div>
                    <div style={{ width: '40px', textAlign: 'right' }}>
                      {Math.round((clusters.filter(c => c.highest_risk < 40).length / clusters.length * 100) || 0)}%
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <div style={{ width: '100px', color: '#ffc107' }}>Medium Risk</div>
                    <div style={{ 
                      flexGrow: 1, 
                      height: '10px', 
                      backgroundColor: '#e9ecef',
                      borderRadius: '5px',
                      overflow: 'hidden'
                    }}>
                      <div 
                        style={{ 
                          width: `${(clusters.filter(c => c.highest_risk >= 40 && c.highest_risk < 70).length / clusters.length * 100) || 0}%`, 
                          height: '100%', 
                          backgroundColor: '#ffc107' 
                        }}
                      ></div>
                    </div>
                    <div style={{ width: '40px', textAlign: 'right' }}>
                      {Math.round((clusters.filter(c => c.highest_risk >= 40 && c.highest_risk < 70).length / clusters.length * 100) || 0)}%
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <div style={{ width: '100px', color: '#dc3545' }}>High Risk</div>
                    <div style={{ 
                      flexGrow: 1, 
                      height: '10px', 
                      backgroundColor: '#e9ecef',
                      borderRadius: '5px',
                      overflow: 'hidden'
                    }}>
                      <div 
                        style={{ 
                          width: `${(clusters.filter(c => c.highest_risk >= 70).length / clusters.length * 100) || 0}%`, 
                          height: '100%', 
                          backgroundColor: '#dc3545' 
                        }}
                      ></div>
                    </div>
                    <div style={{ width: '40px', textAlign: 'right' }}>
                      {Math.round((clusters.filter(c => c.highest_risk >= 70).length / clusters.length * 100) || 0)}%
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            <div style={{ 
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              padding: '20px',
              boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
              border: '1px solid #e0e0e0'
            }}>
              <h3 style={{ margin: '0 0 15px 0', fontSize: '20px', color: '#333' }}>Detected Clusters</h3>
              <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #dee2e6' }}>
                      <th style={{ textAlign: 'left', padding: '10px', fontWeight: '600' }}>Cluster ID</th>
                      <th style={{ textAlign: 'left', padding: '10px', fontWeight: '600' }}>Wallets</th>
                      <th style={{ textAlign: 'left', padding: '10px', fontWeight: '600' }}>Transactions</th>
                      <th style={{ textAlign: 'left', padding: '10px', fontWeight: '600' }}>Risk Level</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clusters.slice(0, 10).map((cluster, idx) => (
                      <tr key={idx} style={{ 
                        borderBottom: '1px solid #e9ecef',
                        '&:hover': { backgroundColor: '#e9ecef' }
                      }}>
                        <td style={{ padding: '10px', fontWeight: '600' }}>
                          {cluster.id}
                        </td>
                        <td style={{ padding: '10px' }}>
                          {cluster.wallet_addresses.length}
                        </td>
                        <td style={{ padding: '10px' }}>
                          {cluster.transaction_count}
                        </td>
                        <td style={{ padding: '10px' }}>
                          <span style={{ 
                            backgroundColor: cluster.highest_risk > 70 ? '#dc3545' : cluster.highest_risk > 40 ? '#ffc107' : '#28a745',
                            color: 'white',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '10px'
                          }}>
                            {cluster.highest_risk > 70 ? 'High' : cluster.highest_risk > 40 ? 'Medium' : 'Low'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <footer style={{ 
          marginTop: '40px',
          padding: '20px',
          borderTop: '1px solid #e0e0e0',
          textAlign: 'center',
          color: '#666',
          fontSize: '14px'
        }}>
          <p>Breaking the Chain: Detecting and Tracing Illicit Cryptocurrency Transactions</p>
          <p>Real-time monitoring powered by blockchain analysis and AI algorithms</p>
          <p>Cyber Police Edition</p>
        </footer>
      </div>
    </div>
  );
};

export default App;