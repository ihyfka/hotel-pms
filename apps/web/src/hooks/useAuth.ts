"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { pmsService } from "@/lib/pmsService";
import type { StaffUser } from "@/types";

export function useAuth() {
  const router = useRouter();
  const [user, setUser] = useState<StaffUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const me = await pmsService.getMe();
      setUser(me);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    pmsService
      .getMe()
      .then((me) => {
        if (active) setUser(me);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (identifier: string, password: string) => {
      setIsLoading(true);
      try {
        const loggedIn = await pmsService.login(identifier, password);
        setUser(loggedIn);
        router.push("/staff/dashboard");
        return loggedIn;
      } finally {
        setIsLoading(false);
      }
    },
    [router],
  );

  const logout = useCallback(async () => {
    setIsLoading(true);
    try {
      await pmsService.logout();
      setUser(null);
      router.push("/staff/login");
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  return {
    user,
    role: user?.role,
    isAuthenticated: Boolean(user),
    isLoading,
    login,
    logout,
    refresh,
  };
}
