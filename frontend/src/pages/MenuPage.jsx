import { useMemo, useState } from 'react';
import {
  ChefHat,
  Clock,
  Leaf,
  Pencil,
  Plus,
  RefreshCw,
  Tags,
  Trash2,
  UtensilsCrossed,
  Drumstick,
  BookOpen,
  CheckCircle2,
} from 'lucide-react';
import api, { getErrorMessage, resolveAssetUrl } from '../api/client';
import { useApi } from '../hooks/useApi';
import { useDebounce } from '../hooks/useDebounce';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../context/ConfirmContext';
import { useToast } from '../context/ToastContext';
import { EmptyState, ErrorState, PageHeader, SearchInput, SegmentedTabs, Skeleton } from '../components/ui/Primitives';
import MenuItemFormModal from '../components/menu/MenuItemFormModal';
import CategoryManagerModal from '../components/menu/CategoryManagerModal';
import RecipeModal from '../components/menu/RecipeModal';
import { formatCurrency } from '../utils/format';

function DishImage({ item }) {
  const [failed, setFailed] = useState(false);
  const src = resolveAssetUrl(item.imageUrl);
  if (!src || failed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400">
        <ChefHat className="h-12 w-12" />
      </div>
    );
  }
  return <img src={src} alt={item.name} loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />;
}

export default function MenuPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const { isAdmin } = useAuth();

  const menuApi = useApi(() => api.get('/menu-items').then((r) => r.data || []), []);
  const catApi = useApi(() => api.get('/categories').then((r) => r.data || []), []);

  const menu = menuApi.data || [];
  const categories = catApi.data || [];
  const loading = (menuApi.loading && !menuApi.data) || (catApi.loading && !catApi.data);
  const error = menuApi.error && !menuApi.data ? menuApi.errorMessage : catApi.error && !catApi.data ? catApi.errorMessage : '';

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [availability, setAvailability] = useState('all');
  const [diet, setDiet] = useState('all');
  const debouncedSearch = useDebounce(search, 250);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [recipeItem, setRecipeItem] = useState(null);

  const categoryCounts = useMemo(() => {
    const map = {};
    menu.forEach((item) => {
      map[item.categoryId] = (map[item.categoryId] || 0) + 1;
    });
    return map;
  }, [menu]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return menu.filter((item) => {
      if (categoryId !== 'all' && String(item.categoryId) !== String(categoryId)) return false;
      if (availability === 'available' && !item.available) return false;
      if (availability === 'unavailable' && item.available) return false;
      if (diet === 'veg' && !item.vegetarian) return false;
      if (diet === 'nonveg' && item.vegetarian) return false;
      if (q) {
        const hay = `${item.name} ${item.description || ''} ${item.categoryName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [menu, categoryId, availability, diet, debouncedSearch]);

  const hasFilters = search || categoryId !== 'all' || availability !== 'all' || diet !== 'all';

  const resetFilters = () => {
    setSearch('');
    setCategoryId('all');
    setAvailability('all');
    setDiet('all');
  };

  const reloadAll = async () => {
    await Promise.all([menuApi.reload({ silent: true }), catApi.reload({ silent: true })]);
  };

  const openAdd = () => {
    if (categories.length === 0) {
      toast.warning('Create at least one menu category before adding dishes.');
      setCategoryModalOpen(true);
      return;
    }
    setEditingItem(null);
    setItemModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setItemModalOpen(true);
  };

  const handleItemSaved = (saved) => {
    menuApi.setData((prev) => {
      const list = prev || [];
      const exists = list.some((i) => i.id === saved.id);
      return exists ? list.map((i) => (i.id === saved.id ? saved : i)) : [saved, ...list];
    });
    // Category counts may have changed
    catApi.reload({ silent: true });
  };

  const handleDelete = async (item) => {
    const ok = await confirm({
      title: `Delete “${item.name}”?`,
      message:
        'Dishes that have never been ordered are removed permanently. Dishes with order history are protected by the server — mark those unavailable instead.',
      confirmLabel: 'Delete Dish',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/menu-items/${item.id}`);
      menuApi.setData((prev) => (prev || []).filter((i) => i.id !== item.id));
      toast.success(`“${item.name}” was deleted from the menu.`);
      catApi.reload({ silent: true });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to delete this dish.'));
    }
  };

  const handleRecipeSaved = (recipe) => {
    menuApi.setData((prev) =>
      (prev || []).map((i) =>
        i.id === recipe.menuItemId ? { ...i, recipeConfigured: (recipe.ingredients || []).length > 0 } : i
      )
    );
  };

  const refreshAll = () => {
    menuApi.reload({ silent: true });
    catApi.reload({ silent: true });
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Menu Management"
        title="Menu"
        description="Curate dishes, pricing and availability. Link recipes so ingredient stock is deducted automatically with every confirmed order."
      >
        <button type="button" className="btn-secondary" onClick={refreshAll} disabled={menuApi.loading || catApi.loading}>
          <RefreshCw className={`h-4 w-4 ${menuApi.loading || catApi.loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
        {isAdmin && (
          <>
            <button type="button" className="btn-secondary" onClick={() => setCategoryModalOpen(true)}>
              <Tags className="h-4 w-4" /> Manage Categories
            </button>
            <button type="button" className="btn-primary" onClick={openAdd}>
              <Plus className="h-4 w-4" /> Add Item
            </button>
          </>
        )}
      </PageHeader>

      {/* Toolbar */}
      <div className="card mb-5 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <SearchInput value={search} onChange={setSearch} placeholder="Search dishes, descriptions, categories…" className="w-full lg:max-w-sm" />
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedTabs
              value={diet}
              onChange={setDiet}
              options={[
                { value: 'all', label: 'All' },
                { value: 'veg', label: 'Veg', icon: Leaf },
                { value: 'nonveg', label: 'Non-veg', icon: Drumstick },
              ]}
            />
            <select className="input input-sm w-auto" value={availability} onChange={(e) => setAvailability(e.target.value)} aria-label="Filter by availability">
              <option value="all">All availability</option>
              <option value="available">Available only</option>
              <option value="unavailable">Unavailable only</option>
            </select>
          </div>
        </div>

        <div className="no-scrollbar mt-3.5 flex gap-1.5 overflow-x-auto border-t border-slate-100 pb-0.5 pt-3.5">
          <button
            type="button"
            onClick={() => setCategoryId('all')}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              categoryId === 'all' ? 'bg-navy-950 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Items <span className="ml-1 opacity-70">{menu.length}</span>
          </button>
          {categories.map((cat) => {
            const active = String(categoryId) === String(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryId(String(cat.id))}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active ? 'bg-navy-950 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat.icon ? `${cat.icon} ` : ''}
                {cat.name} <span className="ml-1 opacity-70">{categoryCounts[cat.id] || 0}</span>
              </button>
            );
          })}
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={reloadAll} />
      ) : loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="card overflow-hidden">
              <Skeleton className="h-40 w-full rounded-none" />
              <div className="space-y-2.5 p-4">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/3" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-9 w-full rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={UtensilsCrossed}
          title={hasFilters ? 'No dishes match these filters' : 'Your menu is empty'}
          description={
            hasFilters
              ? 'Try a different category, search term or clear the availability and diet filters.'
              : 'Add your first dish so guests can start ordering from the POS.'
          }
          action={
            hasFilters ? (
              <button type="button" className="btn-secondary" onClick={resetFilters}>
                Clear filters
              </button>
            ) : isAdmin ? (
              <button type="button" className="btn-primary" onClick={openAdd}>
                <Plus className="h-4 w-4" /> Add Item
              </button>
            ) : null
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((item) => (
            <article key={item.id} className="card group flex flex-col overflow-hidden transition-shadow hover:shadow-soft">
              <div className="relative h-40 overflow-hidden bg-slate-100">
                <DishImage item={item} />
                <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-navy-950/40 to-transparent" />
                <span className="absolute left-3 top-3 inline-flex h-6 w-6 items-center justify-center rounded-md border-2 border-white bg-white shadow-sm">
                  <span className={`h-2.5 w-2.5 rounded-full ${item.vegetarian ? 'bg-emerald-600' : 'bg-rose-600'}`} />
                </span>
                <span
                  className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide shadow-sm ${
                    item.available ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
                  }`}
                >
                  {item.available ? 'Available' : 'Unavailable'}
                </span>
                <span className="absolute bottom-3 left-3 rounded-xl bg-white/95 px-2.5 py-1 font-display text-sm font-extrabold text-slate-900 shadow-sm backdrop-blur">
                  {formatCurrency(item.price)}
                </span>
                <span
                  className={`absolute bottom-3 right-3 rounded-full px-2.5 py-1 text-[10px] font-bold backdrop-blur ${
                    item.recipeConfigured ? 'bg-navy-950/80 text-emerald-300' : 'bg-navy-950/60 text-slate-200'
                  }`}
                  title={item.recipeConfigured ? 'Ingredient stock is deducted automatically for this dish' : 'No recipe linked — stock is not deducted automatically'}
                >
                  {item.recipeConfigured ? '● Recipe linked' : 'No recipe'}
                </span>
              </div>

              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-[15px] font-bold leading-snug text-slate-900">{item.name}</h3>
                </div>
                <p className="mt-0.5 text-[11px] font-bold uppercase tracking-wide" style={{ color: categories.find((c) => c.id === item.categoryId)?.color || '#64748b' }}>
                  {item.categoryName}
                </p>
                {item.description && <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-500">{item.description}</p>}

                <div className="mt-3 flex items-center gap-3 text-[11px] font-medium text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-slate-400" /> {item.prepTimeMinutes || 10} min
                  </span>
                  <span className={`inline-flex items-center gap-1 ${item.vegetarian ? 'text-emerald-600' : 'text-rose-600'}`}>
                    <Leaf className="h-3.5 w-3.5" /> {item.vegetarian ? 'Veg' : 'Non-veg'}
                  </span>
                </div>

                {isAdmin && (
                  <div className="mt-4 flex items-center gap-1.5 border-t border-slate-100 pt-3.5">
                    <button type="button" className="btn-secondary btn-sm flex-1" onClick={() => setRecipeItem(item)}>
                      <BookOpen className="h-3.5 w-3.5" /> {item.recipeConfigured ? 'Edit Recipe' : 'Add Recipe'}
                    </button>
                    <button type="button" className="btn-icon h-8 w-8 border border-slate-200" onClick={() => openEdit(item)} title="Edit dish" aria-label={`Edit ${item.name}`}>
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      className="btn-icon h-8 w-8 border border-slate-200 hover:bg-rose-50 hover:text-rose-600"
                      onClick={() => handleDelete(item)}
                      title="Delete dish"
                      aria-label={`Delete ${item.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
                {!isAdmin && item.available && (
                  <div className="mt-4 flex items-center gap-1.5 border-t border-slate-100 pt-3.5 text-[11px] font-medium text-slate-400">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Order from the POS
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {isAdmin && (
        <>
          <MenuItemFormModal
            open={itemModalOpen}
            onClose={() => setItemModalOpen(false)}
            item={editingItem}
            categories={categories}
            onSaved={handleItemSaved}
          />
          <CategoryManagerModal
            open={categoryModalOpen}
            onClose={() => setCategoryModalOpen(false)}
            categories={categories}
            onChanged={reloadAll}
          />
          <RecipeModal
            open={Boolean(recipeItem)}
            item={recipeItem}
            onClose={() => setRecipeItem(null)}
            onSaved={handleRecipeSaved}
          />
        </>
      )}
    </div>
  );
}
