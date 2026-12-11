
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "alternatives": {
                  Row: {
                    "id": string,"position": number,"question_id": string,"style": string,"text": string,"weight": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"position": number,"question_id": string,"style": string,"text": string,"weight"?: number
                  }
                  Update: {
                    "id"?: string,"position"?: number,"question_id"?: string,"style"?: string,"text"?: string,"weight"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "alternatives_question_id_fkey"
      columns: ["question_id"]
isOneToOne: false
      referencedRelation: "questions"
      referencedColumns: ["id"]
    }
                  ]
                },"answers": {
                  Row: {
                    "alternative_id": string,"answered_at": string,"attempt_id": string,"id": string,"question_id": string,"second_alternative_id": string | null,"version_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alternative_id": string,"answered_at"?: string,"attempt_id": string,"id"?: string,"question_id": string,"second_alternative_id"?: string | null,"version_id": string
                  }
                  Update: {
                    "alternative_id"?: string,"answered_at"?: string,"attempt_id"?: string,"id"?: string,"question_id"?: string,"second_alternative_id"?: string | null,"version_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "answers_alternative_id_fkey"
      columns: ["alternative_id"]
isOneToOne: false
      referencedRelation: "alternatives"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "answers_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: false
      referencedRelation: "attempt_version_outcomes"
      referencedColumns: ["attempt_id"]
    },{
      foreignKeyName: "answers_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: false
      referencedRelation: "purchase_attempts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "answers_question_id_fkey"
      columns: ["question_id"]
isOneToOne: false
      referencedRelation: "questions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "answers_second_alternative_id_fkey"
      columns: ["second_alternative_id"]
isOneToOne: false
      referencedRelation: "alternatives"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "answers_version_id_fkey"
      columns: ["version_id"]
isOneToOne: false
      referencedRelation: "attempt_version_outcomes"
      referencedColumns: ["version_id"]
    },{
      foreignKeyName: "answers_version_id_fkey"
      columns: ["version_id"]
isOneToOne: false
      referencedRelation: "questionnaire_versions"
      referencedColumns: ["id"]
    }
                  ]
                },"automation_errors": {
                  Row: {
                    "context": Json | null,"created_at": string,"id": string,"message": string,"order_id": string | null,"resolved_at": string | null,"step": string
                  }
                  ComputedFields: never
                  Insert: {
                    "context"?: Json | null,"created_at"?: string,"id"?: string,"message": string,"order_id"?: string | null,"resolved_at"?: string | null,"step": string
                  }
                  Update: {
                    "context"?: Json | null,"created_at"?: string,"id"?: string,"message"?: string,"order_id"?: string | null,"resolved_at"?: string | null,"step"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "automation_errors_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "automation_errors_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "sales_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"consent_records": {
                  Row: {
                    "accepted_at": string,"attempt_id": string,"consent_text": string,"consent_text_version": string,"created_at": string,"customer_id": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string,"attempt_id": string,"consent_text": string,"consent_text_version": string,"created_at"?: string,"customer_id": string,"id"?: string
                  }
                  Update: {
                    "accepted_at"?: string,"attempt_id"?: string,"consent_text"?: string,"consent_text_version"?: string,"created_at"?: string,"customer_id"?: string,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "consent_records_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: true
      referencedRelation: "attempt_version_outcomes"
      referencedColumns: ["attempt_id"]
    },{
      foreignKeyName: "consent_records_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: true
      referencedRelation: "purchase_attempts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "consent_records_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    }
                  ]
                },"content_templates": {
                  Row: {
                    "block": string | null,"body": string,"created_at": string,"id": string,"kind": string,"position": number,"secondary_style": string | null,"style": string | null,"updated_at": string,"version_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "block"?: string | null,"body": string,"created_at"?: string,"id"?: string,"kind": string,"position"?: number,"secondary_style"?: string | null,"style"?: string | null,"updated_at"?: string,"version_id": string
                  }
                  Update: {
                    "block"?: string | null,"body"?: string,"created_at"?: string,"id"?: string,"kind"?: string,"position"?: number,"secondary_style"?: string | null,"style"?: string | null,"updated_at"?: string,"version_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "content_templates_version_id_fkey"
      columns: ["version_id"]
isOneToOne: false
      referencedRelation: "content_versions"
      referencedColumns: ["id"]
    }
                  ]
                },"content_versions": {
                  Row: {
                    "created_at": string,"id": string,"published_at": string | null,"status": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"published_at"?: string | null,"status": string,"updated_at"?: string,"version": number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"published_at"?: string | null,"status"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    
                  ]
                },"customers": {
                  Row: {
                    "created_at": string,"email": string,"id": string,"name": string,"updated_at": string,"whatsapp": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"id"?: string,"name": string,"updated_at"?: string,"whatsapp": string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"id"?: string,"name"?: string,"updated_at"?: string,"whatsapp"?: string
                  }
                  Relationships: [
                    
                  ]
                },"deletion_requests": {
                  Row: {
                    "completed_at": string | null,"confirmed_at": string | null,"created_at": string,"email": string | null,"expires_at": string,"id": string,"last_error": string | null,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"confirmed_at"?: string | null,"created_at"?: string,"email"?: string | null,"expires_at": string,"id"?: string,"last_error"?: string | null,"token_hash": string
                  }
                  Update: {
                    "completed_at"?: string | null,"confirmed_at"?: string | null,"created_at"?: string,"email"?: string | null,"expires_at"?: string,"id"?: string,"last_error"?: string | null,"token_hash"?: string
                  }
                  Relationships: [
                    
                  ]
                },"deliveries": {
                  Row: {
                    "attempts": number,"channel": string,"created_at": string,"id": string,"last_error": string | null,"marked_by": string | null,"next_attempt_at": string | null,"order_id": string,"sent_at": string | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"channel": string,"created_at"?: string,"id"?: string,"last_error"?: string | null,"marked_by"?: string | null,"next_attempt_at"?: string | null,"order_id": string,"sent_at"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "attempts"?: number,"channel"?: string,"created_at"?: string,"id"?: string,"last_error"?: string | null,"marked_by"?: string | null,"next_attempt_at"?: string | null,"order_id"?: string,"sent_at"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "deliveries_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "deliveries_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "sales_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "amount_cents": number,"approved_at": string | null,"attempt_id": string | null,"created_at": string,"delivered_at": string | null,"failure_reason": string | null,"generation_attempts": number,"generation_next_at": string | null,"id": string,"is_test": boolean,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"approved_at"?: string | null,"attempt_id"?: string | null,"created_at"?: string,"delivered_at"?: string | null,"failure_reason"?: string | null,"generation_attempts"?: number,"generation_next_at"?: string | null,"id"?: string,"is_test"?: boolean,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "amount_cents"?: number,"approved_at"?: string | null,"attempt_id"?: string | null,"created_at"?: string,"delivered_at"?: string | null,"failure_reason"?: string | null,"generation_attempts"?: number,"generation_next_at"?: string | null,"id"?: string,"is_test"?: boolean,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: false
      referencedRelation: "attempt_version_outcomes"
      referencedColumns: ["attempt_id"]
    },{
      foreignKeyName: "orders_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: false
      referencedRelation: "purchase_attempts"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount_cents": number,"created_at": string,"expires_at": string,"id": string,"order_id": string,"paid_at": string | null,"pix_br_code": string | null,"pix_qr_image": string | null,"provider": string,"provider_charge_id": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"created_at"?: string,"expires_at": string,"id"?: string,"order_id": string,"paid_at"?: string | null,"pix_br_code"?: string | null,"pix_qr_image"?: string | null,"provider"?: string,"provider_charge_id": string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "amount_cents"?: number,"created_at"?: string,"expires_at"?: string,"id"?: string,"order_id"?: string,"paid_at"?: string | null,"pix_br_code"?: string | null,"pix_qr_image"?: string | null,"provider"?: string,"provider_charge_id"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "sales_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"purchase_attempts": {
                  Row: {
                    "created_at": string,"customer_id": string,"delivery_preference": string,"expires_at": string,"id": string,"idempotency_key": string | null,"ip_hash": string | null,"is_test": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"customer_id": string,"delivery_preference": string,"expires_at"?: string,"id"?: string,"idempotency_key"?: string | null,"ip_hash"?: string | null,"is_test"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"customer_id"?: string,"delivery_preference"?: string,"expires_at"?: string,"id"?: string,"idempotency_key"?: string | null,"ip_hash"?: string | null,"is_test"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_attempts_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    }
                  ]
                },"questionnaire_versions": {
                  Row: {
                    "created_at": string,"first_choice_points": number,"id": string,"late_tiebreak_basis": string,"published_at": string | null,"second_choice_points": number,"status": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"first_choice_points"?: number,"id"?: string,"late_tiebreak_basis"?: string,"published_at"?: string | null,"second_choice_points"?: number,"status": string,"updated_at"?: string,"version": number
                  }
                  Update: {
                    "created_at"?: string,"first_choice_points"?: number,"id"?: string,"late_tiebreak_basis"?: string,"published_at"?: string | null,"second_choice_points"?: number,"status"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    
                  ]
                },"questions": {
                  Row: {
                    "chapter": number | null,"id": string,"kind": string,"max_choices": number,"position": number,"text": string,"version_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "chapter"?: number | null,"id"?: string,"kind"?: string,"max_choices"?: number,"position": number,"text": string,"version_id": string
                  }
                  Update: {
                    "chapter"?: number | null,"id"?: string,"kind"?: string,"max_choices"?: number,"position"?: number,"text"?: string,"version_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "questions_version_id_fkey"
      columns: ["version_id"]
isOneToOne: false
      referencedRelation: "attempt_version_outcomes"
      referencedColumns: ["version_id"]
    },{
      foreignKeyName: "questions_version_id_fkey"
      columns: ["version_id"]
isOneToOne: false
      referencedRelation: "questionnaire_versions"
      referencedColumns: ["id"]
    }
                  ]
                },"rate_limits": {
                  Row: {
                    "count": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "count"?: number,"key": string,"window_start": string
                  }
                  Update: {
                    "count"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"result_tokens": {
                  Row: {
                    "created_at": string,"expires_at": string,"id": string,"order_id": string,"revoked_at": string | null,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"expires_at": string,"id"?: string,"order_id": string,"revoked_at"?: string | null,"token_hash": string
                  }
                  Update: {
                    "created_at"?: string,"expires_at"?: string,"id"?: string,"order_id"?: string,"revoked_at"?: string | null,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "result_tokens_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "result_tokens_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "sales_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"results": {
                  Row: {
                    "content": NonNullable<Json>,"created_at": string,"id": string,"order_id": string,"pdf_path": string | null,"points": NonNullable<Json>,"predominant_style": string,"secondary_style": string,"version_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": NonNullable<Json>,"created_at"?: string,"id"?: string,"order_id": string,"pdf_path"?: string | null,"points": NonNullable<Json>,"predominant_style": string,"secondary_style": string,"version_id": string
                  }
                  Update: {
                    "content"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"order_id"?: string,"pdf_path"?: string | null,"points"?: NonNullable<Json>,"predominant_style"?: string,"secondary_style"?: string,"version_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "results_order_id_fkey"
      columns: ["order_id"]
isOneToOne: true
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "results_order_id_fkey"
      columns: ["order_id"]
isOneToOne: true
      referencedRelation: "sales_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "results_version_id_fkey"
      columns: ["version_id"]
isOneToOne: false
      referencedRelation: "attempt_version_outcomes"
      referencedColumns: ["version_id"]
    },{
      foreignKeyName: "results_version_id_fkey"
      columns: ["version_id"]
isOneToOne: false
      referencedRelation: "questionnaire_versions"
      referencedColumns: ["id"]
    }
                  ]
                },"tester_access_checks": {
                  Row: {
                    "attempt_id": string | null,"checked_at": string,"id": string,"result": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempt_id"?: string | null,"checked_at"?: string,"id"?: string,"result": string
                  }
                  Update: {
                    "attempt_id"?: string | null,"checked_at"?: string,"id"?: string,"result"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tester_access_checks_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: false
      referencedRelation: "attempt_version_outcomes"
      referencedColumns: ["attempt_id"]
    },{
      foreignKeyName: "tester_access_checks_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: false
      referencedRelation: "purchase_attempts"
      referencedColumns: ["id"]
    }
                  ]
                },"webhook_events": {
                  Row: {
                    "event_id": string,"event_type": string,"id": string,"payload": NonNullable<Json>,"processed_at": string | null,"provider": string,"received_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "event_id": string,"event_type": string,"id"?: string,"payload": NonNullable<Json>,"processed_at"?: string | null,"provider"?: string,"received_at"?: string
                  }
                  Update: {
                    "event_id"?: string,"event_type"?: string,"id"?: string,"payload"?: NonNullable<Json>,"processed_at"?: string | null,"provider"?: string,"received_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "attempt_version_outcomes": {
                  Row: {
                    "attempt_id": string,"reached_checkout": boolean | null,"started_at": string | null,"version": number,"version_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"sales_orders": {
                  Row: {
                    "amount_cents": number,"approved_at": string | null,"attempt_id": string | null,"created_at": string,"delivered_at": string | null,"failure_reason": string | null,"id": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                           "amount_cents"?: number | null,"approved_at"?: string | null,"attempt_id"?: string | null,"created_at"?: string | null,"delivered_at"?: string | null,"failure_reason"?: string | null,"id"?: string | null,"status"?: string | null
                         }
                        Update: {
                           "amount_cents"?: number | null,"approved_at"?: string | null,"attempt_id"?: string | null,"created_at"?: string | null,"delivered_at"?: string | null,"failure_reason"?: string | null,"id"?: string | null,"status"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "orders_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: false
      referencedRelation: "attempt_version_outcomes"
      referencedColumns: ["attempt_id"]
    },{
      foreignKeyName: "orders_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: false
      referencedRelation: "purchase_attempts"
      referencedColumns: ["id"]
    }
                  ]
                },"sales_payments": {
                  Row: {
                    "amount_cents": number,"created_at": string,"id": string,"order_id": string,"paid_at": string | null,"provider": string,"status": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "payments_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "sales_orders"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "abort_checkout":
{ Args: { "p_order": string }; Returns: undefined
                           },
"approve_order":
{ Args: { "p_charge_id": string,"p_token_hash": string }; Returns: Json
                           },
"attach_charge":
{ Args: { "p_br_code": string,"p_charge_id": string,"p_expires_at": string,"p_order": string,"p_qr_image": string }; Returns: undefined
                           },
"begin_checkout":
{ Args: { "p_amount": number,"p_attempt": string,"p_renew": boolean }; Returns: Json
                           },
"claim_delivery":
{ Args: { "p_order": string }; Returns: Json
                           },
"claim_generation":
{ Args: { "p_order": string }; Returns: Json
                           },
"complete_deletion_request":
{ Args: { "p_request": string }; Returns: boolean
                           },
"complete_delivery":
{ Args: { "p_order": string }; Returns: undefined
                           },
"confirm_deletion_request":
{ Args: { "p_token_hash": string }; Returns: Json
                           },
"create_purchase_attempt":
{ Args: { "p_check_result"?: string,"p_consent_text": string,"p_consent_version": string,"p_email": string,"p_idempotency_key": string,"p_ip_hash": string,"p_is_test"?: boolean,"p_name": string,"p_preference": string,"p_whatsapp": string }; Returns: string
                           },
"create_test_order":
{ Args: { "p_amount": number,"p_attempt": string,"p_token_hash": string }; Returns: Json
                           },
"erase_customer":
{ Args: { "p_customer": string }; Returns: Json
                           },
"erasure_plan":
{ Args: { "p_customer": string }; Returns: Json
                           },
"fail_delivery":
{ Args: { "p_error": string,"p_order": string }; Returns: Json
                           },
"fail_generation":
{ Args: { "p_order": string,"p_reason": string,"p_retry": boolean }; Returns: Json
                           },
"hit_rate_limit":
{ Args: { "p_key": string,"p_max": number,"p_window_seconds": number }; Returns: boolean
                           },
"paid_customers_due":
{ Args: { "p_limit": number }; Returns: string[]
                           },
"publish_questionnaire_version":
{ Args: { "p_version": string }; Returns: undefined
                           },
"purge_test_data":
{ Args: { "p_attempts": (string)[],"p_grace_hours": number,"p_hours": number }; Returns: Json
                           },
"purge_tester_checks":
{ Args: { "p_limit": number }; Returns: number
                           },
"purge_unpaid_attempts":
{ Args: { "p_limit": number }; Returns: number
                           },
"questionnaire_set_issue":
{ Args: { "p_version": string }; Returns: string
                           },
"record_webhook_event":
{ Args: { "p_event_id": string,"p_event_type": string,"p_payload": Json }; Returns: string
                           },
"reset_delivery":
{ Args: { "p_order": string }; Returns: boolean
                           },
"reset_generation":
{ Args: { "p_order": string }; Returns: boolean
                           },
"save_answer":
{ Args: { "p_alternative": string,"p_attempt": string,"p_question": string,"p_second"?: string }; Returns: number
                           },
"test_data_due_attempts":
{ Args: { "p_grace_hours": number,"p_hours": number }; Returns: string[]
                           },
"test_data_plan":
{ Args: { "p_grace_hours": number,"p_hours": number,"p_limit": number }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
