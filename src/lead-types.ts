export type Settings = {
  enabled: boolean;
  collect_name: boolean;
  collect_username: boolean;
  collect_service: boolean;
  notify_chat: string | null;
};
export type Lead = {
  id: string;
  name: string | null;
  phone: string;
  username: string | null;
  service: string | null;
  status: string;
  consent_text: string;
  consent_at: string;
};
