export type PackageTier = "budget" | "balanced" | "experience";
export type TripStage = "collecting_info" | "awaiting_package_choice" | "itinerary_ready";
export type TripStatus = "draft" | "comparing" | "planned" | "completed";
export type MacroRegion = "Miền Bắc" | "Miền Trung" | "Tây Nguyên" | "Miền Nam";

export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiErrorPayload;
}

// ======================================================
// Contracts: /server (5000) <-> /ai_service (8000)
// ======================================================

export interface TripRequirementsDTO {
  origin: string | null;
  origin_key: string | null;
  duration_days: number | null;
  budget_vnd: number | null;
  travelers: number;
  interests: string[];
  transport_pref: string | null;
  accommodation_style: string | null;
  preferred_destination: string | null;
  travel_month: number | null;
  avoid_conditions: string[];
}

export interface BudgetBreakdownItemDTO {
  category: string;
  amount_vnd: number;
  note: string;
}

export interface TravelPackageDTO {
  tier: PackageTier;
  tier_label: string;
  destination_id: string;
  destination_name: string;
  province: string;
  recommended: boolean;
  tagline: string;
  reason: string;
  transport_mode: string;
  travel_time: string;
  accommodation_type: string;
  estimated_total_vnd: number;
  per_person_vnd: number;
  budget_status: string;
  weather_badge: string;
  highlights: string[];
  pros: string[];
  cons: string[];
  cost_breakdown: BudgetBreakdownItemDTO[];
}

export interface FilteredOutDestinationDTO {
  name: string;
  reason: string;
}

export interface AIChatMessageDTO {
  role: "user" | "assistant";
  content: string;
  stage?: TripStage | null;
  packages: TravelPackageDTO[];
  selected_package?: TravelPackageDTO | null;
  filtered_out: FilteredOutDestinationDTO[];
  agent_trace: string[];
}

export interface AIServiceChatRequest {
  message: string;
  thread_id?: string | null;
  selected_package_tier?: PackageTier | null;
  language?: "vi" | "en";
}

export interface AIServiceChatResponse {
  success: boolean;
  error?: string;
  found?: boolean;
  thread_id: string;
  stage: TripStage;
  reply: string;
  requirements: TripRequirementsDTO;
  missing_fields: string[];
  packages: TravelPackageDTO[];
  selected_package: TravelPackageDTO | null;
  filtered_out: FilteredOutDestinationDTO[];
  itinerary_markdown: string;
  agent_trace: string[];
  messages: AIChatMessageDTO[];
}

// ======================================================
// Contracts: /client (5173) <-> /server (5000)
// ======================================================

export interface TravelProfile {
  defaultOrigin: string;
  defaultTravelers: number;
  typicalBudgetVnd: number;
  favoriteStyles: string[];
  preferredTransport: string;
  preferredAccommodation: string;
  avoidConditions: string[];
}

export interface UserDTO {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  travelProfile: TravelProfile;
  createdAt: string;
}

export interface AuthResponseData {
  user: UserDTO;
  accessToken: string;
}

export interface DestinationDTO {
  id: string;
  name: string;
  province: string;
  region: string;
  macroRegion: MacroRegion;
  lat: number;
  lng: number;
  tags: string[];
  bestMonths: number[];
  rainyMonths: number[];
  minDays: number;
  recommendedDays: number[];
  dailyCostVnd: {
    budget: number;
    balanced: number;
    experience: number;
  };
  highlights: string[];
  signatureFoods: string[];
  description: string;
  imageUrl: string;
  images: string[];
  hasCustomImages?: boolean;
  fallbackImageUrl: string;
  isFavorite?: boolean;
}

export interface ChecklistItemDTO {
  id: string;
  label: string;
  category: "booking" | "packing" | "document" | "other";
  completed: boolean;
}

export interface ExpenseItemDTO {
  id: string;
  category: string;
  title: string;
  amountVnd: number;
  paidBy: string;
  spentAt: string;
}

export interface TripAIGeneratedDTO {
  stage: TripStage;
  requirements: TripRequirementsDTO | Record<string, unknown>;
  packages: TravelPackageDTO[];
  selectedPackage: TravelPackageDTO | null;
  filteredOut: FilteredOutDestinationDTO[];
  itineraryMarkdown: string;
  agentTrace: string[];
  lastSyncedAt: string;
}

export interface TripUserEditsDTO {
  customTitle: string | null;
  coverImageUrl: string | null;
  startDate: string | null;
  endDate: string | null;
  personalNotes: string;
  manualItineraryMarkdown: string | null;
  preferManualItinerary: boolean;
  checklist: ChecklistItemDTO[];
  actualExpenses: ExpenseItemDTO[];
}

export interface TripDTO {
  id: string;
  aiThreadId: string;
  destinationId: string | null;
  destination: string | null;
  region: string | null;
  status: TripStatus;
  coverImages?: string[];
  aiGenerated: TripAIGeneratedDTO;
  userEdits: TripUserEditsDTO;
  sharing: {
    isPublic: boolean;
    shareSlug: string | null;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ClientAIChatResponseData {
  tripId: string | null;
  ai: AIServiceChatResponse;
}

export interface FavoriteDTO {
  id: string;
  destinationId: string;
  destination: string;
  region: string;
  note: string;
  createdAt: string;
}
