import { apiClient } from "./client";
import type {
  AIServiceChatResponse,
  ApiResponse,
  AuthResponseData,
  ChecklistItemDTO,
  ClientAIChatResponseData,
  DestinationDTO,
  ExpenseItemDTO,
  FavoriteDTO,
  MacroRegion,
  PackageTier,
  TravelProfile,
  TripDTO,
  TripStatus,
  UserDTO,
} from "../types/api";

export const authApi = {
  async register(payload: { email: string; password: string; fullName: string }): Promise<AuthResponseData> {
    const { data } = await apiClient.post<ApiResponse<AuthResponseData>>("/auth/register", payload);
    return data.data!;
  },
  async login(payload: { email: string; password: string }): Promise<AuthResponseData> {
    const { data } = await apiClient.post<ApiResponse<AuthResponseData>>("/auth/login", payload);
    return data.data!;
  },
  async me(): Promise<UserDTO> {
    const { data } = await apiClient.get<ApiResponse<{ user: UserDTO }>>("/auth/me");
    return data.data!.user;
  },
  async logout(): Promise<void> {
    await apiClient.post("/auth/logout");
  },
  async updateProfile(payload: {
    fullName?: string;
    avatarUrl?: string | null;
    travelProfile?: Partial<TravelProfile>;
  }): Promise<UserDTO> {
    const { data } = await apiClient.patch<ApiResponse<{ user: UserDTO }>>("/users/profile", payload);
    return data.data!.user;
  },
};

export const destinationsApi = {
  async list(params?: {
    search?: string;
    macroRegion?: MacroRegion;
    tag?: string;
    month?: number;
    page?: number;
    limit?: number;
  }): Promise<{
    items: DestinationDTO[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    availableTags: string[];
  }> {
    const { data } = await apiClient.get<
      ApiResponse<{
        items: DestinationDTO[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
        availableTags: string[];
      }>
    >("/destinations", { params });
    return data.data!;
  },
  async getById(id: string): Promise<DestinationDTO> {
    const { data } = await apiClient.get<ApiResponse<{ destination: DestinationDTO }>>(
      `/destinations/${encodeURIComponent(id)}`
    );
    return data.data!.destination;
  },
};

export const favoritesApi = {
  async list(): Promise<FavoriteDTO[]> {
    const { data } = await apiClient.get<ApiResponse<{ favorites: FavoriteDTO[] }>>("/favorites");
    return data.data!.favorites;
  },
  async add(destinationId: string, note = ""): Promise<FavoriteDTO> {
    const { data } = await apiClient.post<ApiResponse<{ favorite: FavoriteDTO }>>(
      `/favorites/${encodeURIComponent(destinationId)}`,
      { note }
    );
    return data.data!.favorite;
  },
  async remove(destinationId: string): Promise<void> {
    await apiClient.delete(`/favorites/${encodeURIComponent(destinationId)}`);
  },
};

export const aiApi = {
  async chat(payload: {
    message?: string;
    tripId?: string | null;
    threadId?: string | null;
    selectedPackageTier?: PackageTier | null;
    useTravelProfile?: boolean;
    language?: "vi" | "en";
  }): Promise<ClientAIChatResponseData> {
    const { data } = await apiClient.post<ApiResponse<ClientAIChatResponseData>>("/ai/chat", payload);
    return data.data!;
  },
  async getSession(threadId: string): Promise<AIServiceChatResponse> {
    const { data } = await apiClient.get<ApiResponse<AIServiceChatResponse>>(
      `/ai/session/${encodeURIComponent(threadId)}`
    );
    return data.data!;
  },
  async reset(threadId?: string | null): Promise<AIServiceChatResponse> {
    const { data } = await apiClient.post<ApiResponse<AIServiceChatResponse>>("/ai/reset", {
      threadId: threadId ?? null,
    });
    return data.data!;
  },
};

export const tripsApi = {
  async list(): Promise<TripDTO[]> {
    const { data } = await apiClient.get<ApiResponse<{ trips: TripDTO[] }>>("/trips");
    return data.data!.trips;
  },
  async getById(id: string): Promise<TripDTO> {
    const { data } = await apiClient.get<ApiResponse<{ trip: TripDTO }>>(`/trips/${encodeURIComponent(id)}`);
    return data.data!.trip;
  },
  async claim(threadId: string, customTitle?: string | null): Promise<TripDTO> {
    const { data } = await apiClient.post<ApiResponse<{ trip: TripDTO }>>("/trips/claim", {
      threadId,
      customTitle: customTitle ?? null,
    });
    return data.data!.trip;
  },
  async updateEdits(
    id: string,
    payload: {
      status?: TripStatus;
      customTitle?: string | null;
      coverImageUrl?: string | null;
      startDate?: string | null;
      endDate?: string | null;
      personalNotes?: string;
      manualItineraryMarkdown?: string | null;
      preferManualItinerary?: boolean;
      checklist?: ChecklistItemDTO[];
      actualExpenses?: Array<Omit<ExpenseItemDTO, "spentAt"> & { spentAt?: string }>;
    }
  ): Promise<TripDTO> {
    const { data } = await apiClient.patch<ApiResponse<{ trip: TripDTO }>>(
      `/trips/${encodeURIComponent(id)}/edits`,
      payload
    );
    return data.data!.trip;
  },
  async toggleShare(id: string, isPublic: boolean): Promise<TripDTO> {
    const { data } = await apiClient.post<ApiResponse<{ trip: TripDTO }>>(
      `/trips/${encodeURIComponent(id)}/share`,
      { isPublic }
    );
    return data.data!.trip;
  },
  async remove(id: string): Promise<void> {
    await apiClient.delete(`/trips/${encodeURIComponent(id)}`);
  },
  async getPublicShared(shareSlug: string): Promise<TripDTO> {
    const { data } = await apiClient.get<ApiResponse<{ trip: TripDTO }>>(
      `/public/trips/${encodeURIComponent(shareSlug)}`
    );
    return data.data!.trip;
  },
};
