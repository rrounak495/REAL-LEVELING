-- Migration: 20260921000001_fix_avatar_trigger_invoker.sql
-- Description: Ensure protect_avatar_configs_equipment executes as SECURITY INVOKER
-- so current_user correctly evaluates to 'authenticated' during direct client requests.

CREATE OR REPLACE FUNCTION public.protect_avatar_configs_equipment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
DECLARE
    v_slot TEXT;
    v_item_id UUID;
    v_is_valid BOOLEAN;
BEGIN
    IF current_user IN ('authenticated', 'anon') THEN
        FOREACH v_slot IN ARRAY ARRAY[
            'helmet_id', 'armor_id', 'weapon_id', 'gloves_id', 'boots_id', 
            'ring_id', 'title_id', 'frame_id', 'background_id', 'animation_id', 'face_id'
        ]
        LOOP
            EXECUTE format('SELECT ($1).%I', v_slot) INTO v_item_id USING NEW;
            IF v_item_id IS NOT NULL THEN
                -- Check if user owns the item OR if it is a default/free item
                SELECT (
                    EXISTS (SELECT 1 FROM public.user_inventory WHERE user_id = NEW.id AND item_id = v_item_id)
                    OR
                    EXISTS (
                        SELECT 1 FROM public.inventory_items 
                        WHERE id = v_item_id 
                          AND (unlock_method = 'Default' OR (coin_price = 0 AND gem_price = 0 AND required_level <= 1))
                    )
                ) INTO v_is_valid;

                IF NOT v_is_valid THEN
                    RAISE EXCEPTION 'Cannot equip item %: user does not own this item', v_item_id;
                END IF;
            END IF;
        END LOOP;
    END IF;
    RETURN NEW;
END;
$$;
