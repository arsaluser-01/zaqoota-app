import { supabase } from './supabase';

export const feedbackCategories = {
  food: 'Food quality',
  service: 'Service',
  cleanliness: 'Cleanliness',
  value: 'Value for money',
};

export const feedbackRatings = [1, 2, 3, 4, 5] as const;
export type FeedbackRating = typeof feedbackRatings[number];
export type FeedbackCategory = keyof typeof feedbackCategories;
export type FeedbackRatings = Record<'overall' | FeedbackCategory, FeedbackRating | null>;
export type FeedbackSettings = { enabled: boolean; google_review_url: string | null };
export type FeedbackAction = 'review' | 'unread' | 'archive' | 'restore';
export type FeedbackRow = FeedbackRatings & {
  id: string;
  comment: string | null;
  table_label: string | null;
  created_at: string;
  reviewed_at: string | null;
};
export type FeedbackReport = Record<'overall' | FeedbackCategory, number | null> & {
  total: number;
  distribution: number[];
  rows: FeedbackRow[];
};

export function googleReviewUrl(value?: string | null): string | null {
  const trimmed = value?.trim();
  return trimmed && trimmed.length <= 500 &&
    /^https:\/\/(g\.page\/r\/[A-Za-z0-9_-]+\/review|search\.google\.com\/local\/writereview\?placeid=[A-Za-z0-9_-]+)$/.test(trimmed)
    ? trimmed : null;
}

async function feedbackRpc<T>(name: string, parameters: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('Feedback is unavailable.');
  const { data, error } = await supabase.rpc(name, parameters);
  if (error) throw new Error('Feedback could not be processed. Please try again.');
  return data as T;
}

export const isFeedbackAvailable = (code: string) =>
  feedbackRpc<boolean>('feedback_available', { p_code: code });

export function submitFeedback(
  code: string, table: string | null, request: string, visit: string, ratings: FeedbackRatings, comment: string,
) {
  return feedbackRpc<{ status: 'submitted' | 'disabled' | 'limited'; google_review_url?: string | null }>('submit_menu_feedback', {
    p_code: code, p_request: request, p_visit: visit, p_table: table,
    p_overall: ratings.overall, p_food: ratings.food, p_service: ratings.service,
    p_cleanliness: ratings.cleanliness, p_value: ratings.value, p_comment: comment,
  });
}

export function getFeedbackVisit(code: string): string {
  const id = crypto.randomUUID();
  // Session-local only, scoped to this restaurant. Expire the key after 30 minutes.
  try {
    const key = 'zaqoota-feedback:' + code;
    const previous = sessionStorage.getItem(key);
    if (previous) {
      const [timestamp, token] = previous.split(' ');
      if (token && Date.now() - Number(timestamp) < 30 * 60_000) return token;
    }
    sessionStorage.setItem(key, Date.now() + ' ' + id);
  } catch {
    // The caller retains this token while this form is mounted.
  }
  return id;
}

export const loadFeedbackSettings = (restaurant: string) =>
  feedbackRpc<FeedbackSettings>('owner_feedback_settings', { p_restaurant: restaurant });

export const saveFeedbackSettings = (restaurant: string, enabled: boolean, googleUrl: string | null) =>
  feedbackRpc<void>('save_owner_feedback_settings', { p_restaurant: restaurant, p_enabled: enabled, p_google_url: googleUrl });

export const feedbackPageSize = 20;

export function lastFeedbackPage(total: number) {
  return Math.max(0, Math.ceil(total / feedbackPageSize) - 1);
}

export const loadFeedbackReport = (restaurant: string, days: number, rating: number | null, archived: boolean, page: number) =>
  feedbackRpc<FeedbackReport>('owner_feedback_report', {
    p_restaurant: restaurant, p_days: days, p_rating: rating, p_archived: archived, p_offset: page * feedbackPageSize,
  });

export const updateFeedback = (restaurant: string, id: string, action: FeedbackAction) =>
  feedbackRpc<boolean>('update_owner_feedback', { p_restaurant: restaurant, p_feedback: id, p_action: action });
