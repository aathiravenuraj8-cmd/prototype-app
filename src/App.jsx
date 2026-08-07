import React, { useState, useEffect } from 'react';
import { AppShell } from './components/AppShell';
import { HomeView } from './views/HomeView';
import { PayView } from './views/PayView';
import { HistoryView } from './views/HistoryView';
import { SecurityView } from './views/SecurityView';
import {
  getDemoUser,
  setDemoUser,
  removeDemoUser,
  getStoredTransactions
} from './services/storage';

export function App() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('home');
  const [scanMode, setScanMode] = useState(false);
  const [transactions, setTransactions] = useState([]);

  useEffect(() => {
    setUser(getDemoUser());
    setTransactions(getStoredTransactions());
  }, []);

  const handleLogin = (name) => {
    setDemoUser(name);
    setUser(name);
  };

  const handleLogout = () => {
    removeDemoUser();
    setUser(null);
  };

  const handleNavigate = (tabId, options = {}) => {
    setActiveTab(tabId);
    setScanMode(!!options.scan);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTransactionComplete = () => {
    setTransactions(getStoredTransactions());
  };

  const titles = {
    home: 'Home',
    pay: 'Pay',
    history: 'History',
    security: 'Security'
  };

  return (
    <AppShell
      title={user ? titles[activeTab] : null}
      activeTab={activeTab}
      onTabChange={(tab) => handleNavigate(tab)}
    >
      {activeTab === 'home' && (
        <HomeView
          user={user}
          transactions={transactions}
          onLogin={handleLogin}
          onLogout={handleLogout}
          onNavigate={handleNavigate}
        />
      )}

      {activeTab === 'pay' && (
        <PayView
          scanMode={scanMode}
          onTransactionComplete={handleTransactionComplete}
        />
      )}

      {activeTab === 'history' && (
        <HistoryView transactions={transactions} />
      )}

      {activeTab === 'security' && (
        <SecurityView />
      )}
    </AppShell>
  );
}

export default App;
