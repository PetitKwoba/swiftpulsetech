-- Recover schema objects that predated the exported migration history.

CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES auth.users(id) NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id UUID,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage audit logs" ON public.audit_logs
  FOR ALL USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_1 UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  participant_2 UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  last_message_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (participant_1 <> participant_2)
);

CREATE INDEX conversations_participant_1_idx ON public.conversations(participant_1);
CREATE INDEX conversations_participant_2_idx ON public.conversations(participant_2);

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Participants can view conversations" ON public.conversations
  FOR SELECT USING (
    auth.uid() IN (participant_1, participant_2)
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Participants can create conversations" ON public.conversations
  FOR INSERT WITH CHECK (auth.uid() IN (participant_1, participant_2));

CREATE POLICY "Participants can update conversations" ON public.conversations
  FOR UPDATE USING (
    auth.uid() IN (participant_1, participant_2)
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE TABLE public.direct_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE NOT NULL,
  sender_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX direct_messages_conversation_id_idx
  ON public.direct_messages(conversation_id, created_at DESC);

ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Participants can view direct messages" ON public.direct_messages
  FOR SELECT USING (
    EXISTS (
      SELECT 1
      FROM public.conversations
      WHERE conversations.id = direct_messages.conversation_id
        AND auth.uid() IN (conversations.participant_1, conversations.participant_2)
    )
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Participants can send direct messages" ON public.direct_messages
  FOR INSERT WITH CHECK (
    auth.uid() = sender_id
    AND EXISTS (
      SELECT 1
      FROM public.conversations
      WHERE conversations.id = conversation_id
        AND auth.uid() IN (conversations.participant_1, conversations.participant_2)
    )
  );

CREATE POLICY "Participants can mark direct messages read" ON public.direct_messages
  FOR UPDATE USING (
    EXISTS (
      SELECT 1
      FROM public.conversations
      WHERE conversations.id = direct_messages.conversation_id
        AND auth.uid() IN (conversations.participant_1, conversations.participant_2)
    )
  );

CREATE TABLE public.custom_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  permissions JSONB NOT NULL DEFAULT '{}',
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.custom_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage custom roles" ON public.custom_roles
  FOR ALL USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  email_orders BOOLEAN NOT NULL DEFAULT TRUE,
  email_shipments BOOLEAN NOT NULL DEFAULT TRUE,
  email_payments BOOLEAN NOT NULL DEFAULT TRUE,
  email_rfq BOOLEAN NOT NULL DEFAULT TRUE,
  email_promotions BOOLEAN NOT NULL DEFAULT FALSE,
  in_app_orders BOOLEAN NOT NULL DEFAULT TRUE,
  in_app_shipments BOOLEAN NOT NULL DEFAULT TRUE,
  in_app_payments BOOLEAN NOT NULL DEFAULT TRUE,
  in_app_rfq BOOLEAN NOT NULL DEFAULT TRUE,
  in_app_promotions BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their notification preferences"
  ON public.notification_preferences
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.platform_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  value JSONB NOT NULL,
  description TEXT,
  updated_by UUID REFERENCES auth.users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read platform settings"
  ON public.platform_settings
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can manage platform settings"
  ON public.platform_settings
  FOR ALL USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE NOT NULL,
  raised_by UUID REFERENCES auth.users(id) NOT NULL,
  dispute_type TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'resolved', 'rejected')),
  resolution TEXT,
  resolved_by UUID REFERENCES auth.users(id),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX disputes_order_id_idx ON public.disputes(order_id);

ALTER TABLE public.disputes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their disputes" ON public.disputes
  FOR SELECT USING (
    auth.uid() = raised_by
    OR public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1
      FROM public.orders
      WHERE orders.id = disputes.order_id
        AND orders.wholesaler_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.order_items
      WHERE order_items.order_id = disputes.order_id
        AND order_items.producer_id = auth.uid()
    )
  );

CREATE POLICY "Order participants can raise disputes" ON public.disputes
  FOR INSERT WITH CHECK (
    auth.uid() = raised_by
    AND (
      EXISTS (
        SELECT 1
        FROM public.orders
        WHERE orders.id = order_id
          AND orders.wholesaler_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1
        FROM public.order_items
        WHERE order_items.order_id = order_id
          AND order_items.producer_id = auth.uid()
      )
    )
  );

CREATE POLICY "Admins can update disputes" ON public.disputes
  FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.support_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  support_agent_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  assigned_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.support_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Assigned support staff can view assignments"
  ON public.support_assignments
  FOR SELECT USING (
    auth.uid() IN (support_agent_id, assigned_user_id)
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Admins can manage support assignments"
  ON public.support_assignments
  FOR ALL USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.user_suspensions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  suspended_by UUID REFERENCES auth.users(id) NOT NULL,
  reason TEXT NOT NULL,
  suspended_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX user_suspensions_active_user_idx
  ON public.user_suspensions(user_id, is_active);

ALTER TABLE public.user_suspensions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their suspensions" ON public.user_suspensions
  FOR SELECT USING (
    auth.uid() = user_id
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Admins can manage user suspensions" ON public.user_suspensions
  FOR ALL USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.webhook_failures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source TEXT NOT NULL,
  event_type TEXT,
  reference TEXT,
  payload JSONB,
  error_message TEXT,
  retry_count INTEGER NOT NULL DEFAULT 0,
  next_retry_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'retrying', 'resolved', 'failed')),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.webhook_failures ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view webhook failures" ON public.webhook_failures
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_custom_roles_updated_at
  BEFORE UPDATE ON public.custom_roles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_notification_preferences_updated_at
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_platform_settings_updated_at
  BEFORE UPDATE ON public.platform_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_webhook_failures_updated_at
  BEFORE UPDATE ON public.webhook_failures
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
