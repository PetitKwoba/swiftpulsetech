import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface ProductCategory {
  id: string;
  name: string;
  icon: string | null;
  sort_order: number;
  is_active: boolean;
  parent_id: string | null;
}

export function useProductCategories() {
  return useQuery({
    queryKey: ['product-categories-managed'],
    queryFn: async (): Promise<ProductCategory[]> => {
      const { data, error } = await supabase
        .from('product_categories')
        .select('id, name, icon, sort_order, is_active, parent_id')
        .eq('is_active', true)
        .order('sort_order');

      if (error) throw error;
      return data ?? [];
    },
  });
}
