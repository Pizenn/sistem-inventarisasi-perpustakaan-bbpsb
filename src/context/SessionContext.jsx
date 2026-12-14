import { createContext, useContext, useState } from 'react';

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [activeSession, setActiveSession] = useState(() => {
    try {
      const savedSession = localStorage.getItem('activeSession');
      return savedSession ? JSON.parse(savedSession) : null;
    } catch {
      localStorage.removeItem('activeSession');
      return null;
    }
  });

  const joinSession = (sessionData) => {
    localStorage.setItem('activeSession', JSON.stringify(sessionData));
    setActiveSession(sessionData);
  };

  const leaveSession = () => {
    localStorage.removeItem('activeSession');
    setActiveSession(null);
  };

  return (
    <SessionContext.Provider value={{ activeSession, joinSession, leaveSession }}>
      {children}
    </SessionContext.Provider>
  );
}

export const useScanSession = () => useContext(SessionContext);
