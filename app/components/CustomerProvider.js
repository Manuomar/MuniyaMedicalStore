"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

const CustomerContext = createContext({
  user: null,
  loaded: false,
  refreshUser: async () => {},
});

export function CustomerProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loaded, setLoaded] = useState(false);

  const refreshUser = useCallback(async () => {
    try {
      const r = await fetch("/api/auth/me", { cache: "no-store" });
      if (!r.ok) {
        setUser(null);
      } else {
        const j = await r.json();
        setUser(j?.user || null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  return (
    <CustomerContext.Provider value={{ user, loaded, refreshUser }}>
      {children}
    </CustomerContext.Provider>
  );
}

export function useCustomer() {
  return useContext(CustomerContext);
}
