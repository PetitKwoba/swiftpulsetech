import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Check, Plus, X } from 'lucide-react';
import { toast } from 'sonner';

interface Category { id: string; name: string; parent_id: string | null; sort_order: number; is_active: boolean }
interface CategoryRequest { id: string; name: string; producer_id: string; status: string }

export default function CategoryManagement() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [requests, setRequests] = useState<CategoryRequest[]>([]);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');

  const load = async () => {
    const [{ data: categoryData }, { data: requestData }] = await Promise.all([
      supabase.from('product_categories').select('*').order('sort_order'),
      supabase.from('category_requests').select('*').eq('status', 'pending').order('created_at'),
    ]);
    setCategories(categoryData ?? []);
    setRequests(requestData ?? []);
  };

  useEffect(() => { void load(); }, []);

  const addCategory = async () => {
    if (!name.trim()) return;
    const { error } = await supabase.from('product_categories').insert({
      name: name.trim(),
      parent_id: parentId || null,
      sort_order: categories.length * 10 + 10,
    });
    if (error) toast.error(error.message);
    else {
      toast.success('Category added');
      setName('');
      setParentId('');
      await load();
    }
  };

  const toggleCategory = async (category: Category) => {
    const { error } = await supabase
      .from('product_categories')
      .update({ is_active: !category.is_active })
      .eq('id', category.id);
    if (error) toast.error(error.message);
    else await load();
  };

  const reviewRequest = async (request: CategoryRequest, approve: boolean) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    if (approve) {
      const { error } = await supabase.from('product_categories').insert({
        name: request.name.trim(),
        sort_order: categories.length * 10 + 10,
        created_by: user.id,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
    }

    const { error } = await supabase.from('category_requests').update({
      status: approve ? 'approved' : 'rejected',
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
    }).eq('id', request.id);

    if (error) toast.error(error.message);
    else {
      toast.success(approve ? 'Category request approved' : 'Category request rejected');
      await load();
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>Marketplace Categories</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <Input value={name} onChange={event => setName(event.target.value)} placeholder="New category name" />
            <select
              value={parentId}
              onChange={event => setParentId(event.target.value)}
              className="h-10 rounded-md border bg-background px-3 text-sm"
            >
              <option value="">Top-level category</option>
              {categories.filter(category => !category.parent_id).map(category => (
                <option key={category.id} value={category.id}>Under {category.name}</option>
              ))}
            </select>
            <Button onClick={addCategory}><Plus className="mr-1 h-4 w-4" /> Add</Button>
          </div>
          <Table>
            <TableHeader><TableRow><TableHead>Category</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>
              {categories.map(category => (
                <TableRow key={category.id}>
                  <TableCell className="font-medium">
                    {category.parent_id && <span className="mr-2 text-muted-foreground">—</span>}
                    {category.name}
                  </TableCell>
                  <TableCell><Badge variant={category.is_active ? 'default' : 'outline'}>{category.is_active ? 'Visible' : 'Hidden'}</Badge></TableCell>
                  <TableCell className="text-right"><Button size="sm" variant="outline" onClick={() => toggleCategory(category)}>{category.is_active ? 'Hide' : 'Show'}</Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Producer Category Requests</CardTitle></CardHeader>
        <CardContent>
          {requests.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No pending category requests.</p>
          ) : (
            <div className="space-y-3">
              {requests.map(request => (
                <div key={request.id} className="flex items-center justify-between rounded-lg border p-3">
                  <p className="font-medium">{request.name}</p>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => reviewRequest(request, false)}><X className="h-4 w-4" /></Button>
                    <Button size="sm" onClick={() => reviewRequest(request, true)}><Check className="mr-1 h-4 w-4" /> Approve</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
