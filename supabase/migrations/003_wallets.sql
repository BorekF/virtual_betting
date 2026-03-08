-- Wallets table and auth hook: new users get a wallet automatically.
-- Required for signup to succeed (trigger inserts into wallets on auth.users INSERT).

CREATE TABLE IF NOT EXISTS wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE NOT NULL,
  balance DECIMAL(12,2) NOT NULL DEFAULT 10000.00,
  currency TEXT DEFAULT 'USD',
  nickname VARCHAR(50) UNIQUE,
  show_on_leaderboard BOOLEAN DEFAULT FALSE NOT NULL,
  preferred_language VARCHAR(5) DEFAULT 'en' CHECK (preferred_language IN ('en', 'pl')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wallets_user_id ON wallets(user_id);
CREATE INDEX IF NOT EXISTS idx_wallets_nickname ON wallets(nickname) WHERE nickname IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_wallets_leaderboard ON wallets(show_on_leaderboard) WHERE show_on_leaderboard = TRUE;

DROP TRIGGER IF EXISTS update_wallets_updated_at ON wallets;
CREATE TRIGGER update_wallets_updated_at
  BEFORE UPDATE ON wallets
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE wallets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own wallet" ON wallets;
CREATE POLICY "Users can view own wallet"
  ON wallets FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own wallet" ON wallets;
CREATE POLICY "Users can update own wallet"
  ON wallets FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Service role can manage all wallets" ON wallets;
CREATE POLICY "Service role can manage all wallets"
  ON wallets FOR ALL
  USING (auth.role() = 'service_role');

-- Create wallet for new users (runs on signup; avoids "relation wallets does not exist")
CREATE OR REPLACE FUNCTION initialize_wallet_for_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.wallets (user_id, balance)
  VALUES (NEW.id, 10000.00)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION initialize_wallet_for_user();

-- RPC for updating balance (used by bet settlement)
DROP FUNCTION IF EXISTS update_wallet_balance(UUID, DECIMAL, TEXT);
CREATE OR REPLACE FUNCTION update_wallet_balance(
  p_user_id UUID,
  p_amount DECIMAL,
  p_operation TEXT
)
RETURNS TABLE(new_balance DECIMAL, success BOOLEAN) AS $$
DECLARE
  v_current_balance DECIMAL;
  v_new_balance DECIMAL;
BEGIN
  SELECT balance INTO v_current_balance
  FROM wallets
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 0::DECIMAL, FALSE;
    RETURN;
  END IF;

  IF p_operation = 'add' THEN
    v_new_balance := v_current_balance + p_amount;
  ELSIF p_operation = 'subtract' THEN
    v_new_balance := v_current_balance - p_amount;
    IF v_new_balance < 0 THEN
      RETURN QUERY SELECT v_current_balance, FALSE;
      RETURN;
    END IF;
  ELSE
    RETURN QUERY SELECT v_current_balance, FALSE;
    RETURN;
  END IF;

  UPDATE wallets
  SET balance = v_new_balance,
      updated_at = NOW()
  WHERE user_id = p_user_id;

  RETURN QUERY SELECT v_new_balance, TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION update_wallet_balance(UUID, DECIMAL, TEXT) TO authenticated;

COMMENT ON TABLE wallets IS 'User wallets; balance in virtual coins. New users get 10000.';
COMMENT ON COLUMN wallets.nickname IS 'Unique nickname for leaderboard display';
COMMENT ON COLUMN wallets.show_on_leaderboard IS 'User opt-in for leaderboard';
COMMENT ON COLUMN wallets.preferred_language IS 'User preferred language: en or pl';
