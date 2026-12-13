export const USE_MOCK_DATA = false;

export const DEFAULT_HOTEL_ID = "00000000-0000-4000-8000-000000000001";

export const HOTEL_INFO = {
  NAME: "Mofe Hotels",
  SHORT_NAME: "Mofe Hotels",
  CURRENCY: "NGN",
  TOTAL_ROOMS: 30,
  FLOORS: [1, 2, 3] as const,
} as const;

export const QUERY_CONFIG = {
  REALTIME: {
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: true,
  },
  AVAILABILITY: {
    staleTime: 30 * 1000,
    gcTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
  },
} as const;
