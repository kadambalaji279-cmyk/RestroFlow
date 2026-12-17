import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api/client';
import { setCurrency } from '../utils/format';

const RestaurantContext = createContext(null);

export const DEFAULT_RESTAURANT = {
  restaurantName: 'RestroFlow',
  address: '',
  phone: '',
  email: '',
  currency: 'INR',
  gstPercentage: 5,
  logoUrl: '',
};

export function RestaurantProvider({ children }) {
  const [settings, setSettings] = useState(() => ({
    ...DEFAULT_RESTAURANT,
    restaurantName: import.meta.env.VITE_RESTAURANT_NAME || DEFAULT_RESTAURANT.restaurantName,
  }));
  const [loading, setLoading] = useState(true);

  const apply = useCallback((incoming) => {
    if (incoming?.currency) setCurrency(incoming.currency);
    setSettings((prev) => ({ ...DEFAULT_RESTAURANT, ...prev, ...incoming }));
  }, []);

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get('/public/settings');
      apply(data || {});
      return data;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  }, [apply]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const value = useMemo(
    () => ({
      settings,
      loading,
      refresh,
      applySettings: apply,
      restaurantName: settings.restaurantName || 'RestroFlow',
      currency: settings.currency || 'INR',
    }),
    [settings, loading, refresh, apply]
  );

  return <RestaurantContext.Provider value={value}>{children}</RestaurantContext.Provider>;
}

export function useRestaurant() {
  const ctx = useContext(RestaurantContext);
  if (!ctx) throw new Error('useRestaurant must be used within a RestaurantProvider');
  return ctx;
}
