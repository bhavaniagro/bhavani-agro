import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Plus, 
  Boxes, 
  AlertTriangle, 
  CheckCircle2, 
  Search, 
  ArrowDownRight, 
  ArrowUpRight, 
  ShoppingCart,
  Layers,
  Edit,
  Trash2,
  X,
  Filter,
  ChevronDown,
  RotateCcw
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { RawMaterial } from '../../types/erp';
import { ConfirmModal } from '../modals/ConfirmModal';
import { ModuleHeader } from '../common/ModuleHeader';
import { CustomSelect } from '../common/CustomSelect';
import { sortByLatest } from '../../utils/sortUtils';

export const RawMaterialModule: React.FC = () => {
  const { 
    rawMaterials, 
    addRawMaterial, 
    updateRawMaterial,
    deleteRawMaterial,
    setIsQuickAddOpen, 
    setQuickAddType,
    setActiveModule 
  } = useERP();

  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [stockStatusFilter, setStockStatusFilter] = useState<string>('All');
  const [unitFilter, setUnitFilter] = useState<string>('All');
  const [supplierFilter, setSupplierFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<string>('latest');
  const [searchTerm, setSearchTerm] = useState('');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  // Modal states
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingRM, setEditingRM] = useState<RawMaterial | null>(null);
  const [deletingRMId, setDeletingRMId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Click outside to close filter popover
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
        setIsFilterOpen(false);
      }
    };
    if (isFilterOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isFilterOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isFilterOpen) setIsFilterOpen(false);
        if (isAddOpen) setIsAddOpen(false);
        if (editingRM) setEditingRM(null);
        if (deletingRMId) setDeletingRMId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAddOpen, editingRM, deletingRMId, isFilterOpen]);

  // Helper to compute next auto-incremented SKU code starting from RM-1
  const getNextRMSku = (items: RawMaterial[]): string => {
    const existingSkus = new Set(items.map(m => (m.sku || '').trim().toUpperCase()));
    let maxNum = 0;
    for (const item of items) {
      if (item.sku) {
        const match = item.sku.trim().match(/^RM-(\d+)$/i);
        if (match) {
          const val = parseInt(match[1], 10);
          if (!isNaN(val) && val < 1000 && val > maxNum) {
            maxNum = val;
          }
        }
      }
    }
    let nextNum = maxNum + 1;
    while (existingSkus.has(`RM-${nextNum}`)) {
      nextNum++;
    }
    return `RM-${nextNum}`;
  };

  // Add form state
  const [newRM, setNewRM] = useState(() => ({
    sku: getNextRMSku(rawMaterials),
    materialName: '',
    category: 'Mineral Ore' as RawMaterial['category'],
    unit: 'MT' as RawMaterial['unit'],
    minimumStock: 0,
    maximumStock: 0,
    openingStock: 0,
    averageCost: 0,
    storageLocation: '',
    primarySupplier: '',
    reorderLevel: 0
  }));

  const resetRMForm = () => {
    setNewRM({
      sku: getNextRMSku(rawMaterials),
      materialName: '',
      category: 'Mineral Ore',
      unit: 'MT',
      minimumStock: 0,
      maximumStock: 0,
      openingStock: 0,
      averageCost: 0,
      storageLocation: '',
      primarySupplier: '',
      reorderLevel: 0
    });
  };

  // Auto-generate fresh auto-incremented SKU when modal opens
  useEffect(() => {
    if (isAddOpen) {
      setNewRM(prev => ({
        ...prev,
        sku: getNextRMSku(rawMaterials)
      }));
    }
  }, [isAddOpen, rawMaterials]);

  const unitOptions: RawMaterial['unit'][] = ['MT', 'KG', 'Bags', 'Liters', 'Units', 'NOS'];

  const categories = [
    'All',
    'Mineral Ore',
    'Organic Input',
    'Microbial',
    'Chemical & Additive',
    'Packaging',
    'Consumable'
  ];

  const uniqueUnits = useMemo(() => {
    const units = new Set<string>();
    rawMaterials.forEach(rm => {
      if (rm.unit && rm.unit.trim()) units.add(rm.unit.trim());
    });
    return Array.from(units).sort();
  }, [rawMaterials]);

  const uniqueSuppliers = useMemo(() => {
    const supps = new Set<string>();
    rawMaterials.forEach(rm => {
      if (rm.primarySupplier && rm.primarySupplier.trim()) {
        supps.add(rm.primarySupplier.trim());
      }
    });
    return Array.from(supps).sort();
  }, [rawMaterials]);

  const activePopoverFilterCount =
    (stockStatusFilter !== 'All' ? 1 : 0) +
    (unitFilter !== 'All' ? 1 : 0) +
    (supplierFilter !== 'All' ? 1 : 0) +
    (sortBy !== 'latest' ? 1 : 0);

  const isFilterActive =
    categoryFilter !== 'All' ||
    stockStatusFilter !== 'All' ||
    unitFilter !== 'All' ||
    supplierFilter !== 'All' ||
    sortBy !== 'latest';

  const resetAllFilters = () => {
    setCategoryFilter('All');
    setStockStatusFilter('All');
    setUnitFilter('All');
    setSupplierFilter('All');
    setSortBy('latest');
    setSearchTerm('');
  };

  const filteredMaterials = useMemo(() => {
    const filtered = rawMaterials.filter(rm => {
      const matchesCat = categoryFilter === 'All' || rm.category === categoryFilter;

      const isBelowReorder = rm.currentStock <= rm.reorderLevel;
      let matchesStock = true;
      if (stockStatusFilter === 'reorder') matchesStock = isBelowReorder;
      else if (stockStatusFilter === 'adequate') matchesStock = !isBelowReorder;
      else if (stockStatusFilter === 'in_stock') matchesStock = rm.currentStock > 0;
      else if (stockStatusFilter === 'out_of_stock') matchesStock = rm.currentStock <= 0;

      const matchesUnit = unitFilter === 'All' || rm.unit === unitFilter;

      let matchesSupplier = true;
      if (supplierFilter === 'Unassigned') {
        matchesSupplier = !rm.primarySupplier || !rm.primarySupplier.trim();
      } else if (supplierFilter !== 'All') {
        matchesSupplier = (rm.primarySupplier || '').trim() === supplierFilter;
      }

      const term = searchTerm.toLowerCase();
      const matchesSearch =
        !term ||
        rm.materialName.toLowerCase().includes(term) ||
        rm.sku.toLowerCase().includes(term) ||
        (rm.primarySupplier || '').toLowerCase().includes(term);

      return matchesCat && matchesStock && matchesUnit && matchesSupplier && matchesSearch;
    });

    if (sortBy === 'latest') {
      return sortByLatest(filtered);
    }

    return [...filtered].sort((a, b) => {
      if (sortBy === 'name-asc') return a.materialName.localeCompare(b.materialName);
      if (sortBy === 'name-desc') return b.materialName.localeCompare(a.materialName);
      if (sortBy === 'stock-desc') return b.currentStock - a.currentStock;
      if (sortBy === 'stock-asc') return a.currentStock - b.currentStock;
      return 0;
    });
  }, [rawMaterials, categoryFilter, stockStatusFilter, unitFilter, supplierFilter, sortBy, searchTerm]);

  const stockStatusLabels: Record<string, string> = {
    reorder: 'Reorder / Low Stock',
    adequate: 'Adequate Stock',
    in_stock: 'In Stock (> 0)',
    out_of_stock: 'Out of Stock (0)'
  };

  const sortLabels: Record<string, string> = {
    'name-asc': 'Name (A-Z)',
    'name-desc': 'Name (Z-A)',
    'stock-desc': 'Stock (High-Low)',
    'stock-asc': 'Stock (Low-High)'
  };

  const totalRawStockValue = rawMaterials.reduce((acc, curr) => {
    const qty = curr.unit === 'MT' ? curr.currentStock : curr.currentStock;
    return acc + (qty * curr.averageCost);
  }, 0);

  const lowStockCount = rawMaterials.filter(r => r.currentStock <= r.reorderLevel).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <ModuleHeader
        tabs={
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-neutral-200 pb-3">
            <div className="flex items-center gap-1 overflow-x-auto w-full lg:w-auto p-1 bg-neutral-100 rounded-lg">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    categoryFilter === cat ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 w-full lg:w-auto justify-end">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  placeholder="Search material SKU, name..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="text-xs pl-8 pr-3 py-1.5 bg-white border border-neutral-200 rounded-md w-full outline-none text-neutral-800"
                />
              </div>

              {/* Filter Button & Dropdown Popover */}
              <div className="relative" ref={filterRef}>
                <button
                  type="button"
                  id="raw-material-filter-btn"
                  onClick={() => setIsFilterOpen(!isFilterOpen)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 border transition-all cursor-pointer whitespace-nowrap ${
                    activePopoverFilterCount > 0
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900 shadow-2xs font-semibold'
                      : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50 hover:border-neutral-300 shadow-2xs'
                  }`}
                  title="Filter raw materials"
                >
                  <Filter className={`w-3.5 h-3.5 ${activePopoverFilterCount > 0 ? 'text-emerald-700' : 'text-neutral-500'}`} />
                  <span>Filter</span>
                  <ChevronDown className={`w-3 h-3 text-neutral-400 transition-transform duration-200 ${isFilterOpen ? 'rotate-180 text-neutral-700' : ''}`} />
                  {activePopoverFilterCount > 0 && (
                    <span className="w-4 h-4 rounded-full bg-emerald-700 text-white text-[10px] font-bold flex items-center justify-center">
                      {activePopoverFilterCount}
                    </span>
                  )}
                </button>

                {isFilterOpen && (
                  <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white rounded-xl shadow-xl border border-neutral-200 p-4 z-40 space-y-3.5 text-xs">
                    <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
                      <div className="flex items-center gap-1.5 font-semibold text-neutral-900">
                        <Filter className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Raw Material Filters</span>
                      </div>
                      {isFilterActive && (
                        <button
                          type="button"
                          onClick={resetAllFilters}
                          className="text-[11px] text-neutral-500 hover:text-rose-600 cursor-pointer transition-colors"
                        >
                          Reset All
                        </button>
                      )}
                    </div>

                    {/* Stock Status Filter */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-neutral-700">
                        Stock Status / Reorder Alert
                      </label>
                      <CustomSelect
                        value={stockStatusFilter}
                        onChange={setStockStatusFilter}
                        options={[
                          { value: 'All', label: 'All Stock Statuses' },
                          { value: 'reorder', label: 'Low Stock / Reorder Alert' },
                          { value: 'adequate', label: 'Adequate Stock' },
                          { value: 'in_stock', label: 'In Stock (> 0)' },
                          { value: 'out_of_stock', label: 'Out of Stock (0)' }
                        ]}
                      />
                    </div>

                    {/* Unit Filter */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-neutral-700">
                        Measurement Unit
                      </label>
                      <CustomSelect
                        value={unitFilter}
                        onChange={setUnitFilter}
                        options={[
                          { value: 'All', label: 'All Units' },
                          ...uniqueUnits.map(u => ({ value: u, label: u }))
                        ]}
                      />
                    </div>

                    {/* Supplier Filter */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-neutral-700">
                        Primary Supplier
                      </label>
                      <CustomSelect
                        value={supplierFilter}
                        onChange={setSupplierFilter}
                        options={[
                          { value: 'All', label: 'All Suppliers' },
                          { value: 'Unassigned', label: 'Unassigned / No Supplier' },
                          ...uniqueSuppliers.map(s => ({ value: s, label: s }))
                        ]}
                      />
                    </div>

                    {/* Sort Order */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-neutral-700">
                        Sort Order
                      </label>
                      <CustomSelect
                        value={sortBy}
                        onChange={setSortBy}
                        options={[
                          { value: 'latest', label: 'Latest Added First' },
                          { value: 'name-asc', label: 'Material Name (A to Z)' },
                          { value: 'name-desc', label: 'Material Name (Z to A)' },
                          { value: 'stock-desc', label: 'Current Stock (High to Low)' },
                          { value: 'stock-asc', label: 'Current Stock (Low to High)' }
                        ]}
                      />
                    </div>

                    <div className="pt-2 border-t border-neutral-100 flex items-center justify-between">
                      <span className="text-[10px] text-neutral-500">
                        Showing {filteredMaterials.length} of {rawMaterials.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsFilterOpen(false)}
                        className="px-3 py-1 bg-neutral-900 hover:bg-neutral-800 text-white rounded text-xs font-semibold cursor-pointer"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {isFilterActive && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="px-2.5 py-1.5 text-xs text-neutral-600 hover:text-rose-600 border border-neutral-200 hover:border-rose-200 rounded-md bg-white hover:bg-rose-50 transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-2xs"
                  title="Reset all filters"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        }
      >
        <div>
          <h1 className="text-xl font-bold tracking-tight text-neutral-900">
            Raw Material Inventory &amp; Stock Ledger
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Stock ledger tracking opening stock, purchases, production consumption, and current available balance.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
          onClick={() => { resetRMForm(); setIsAddOpen(true); }}
            className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Raw Material</span>
          </button>
          <button
            onClick={() => {
              setQuickAddType('Purchase Order');
              setIsQuickAddOpen(true);
            }}
            className="px-3.5 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>Reorder Raw Material</span>
          </button>
        </div>
      </ModuleHeader>

      {/* Active Filter Chips Bar */}
      {isFilterActive && (
        <div className="flex flex-wrap items-center gap-2 text-xs bg-white border border-neutral-200 rounded-lg px-3 py-2 shadow-2xs">
          <span className="text-neutral-500 font-medium mr-1">Active Filters:</span>
          {categoryFilter !== 'All' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-neutral-100 text-neutral-800 rounded border border-neutral-200 text-[11px] font-medium">
              <span>Category: <strong>{categoryFilter}</strong></span>
              <button type="button" onClick={() => setCategoryFilter('All')} className="hover:text-rose-600 cursor-pointer">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {stockStatusFilter !== 'All' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-900 rounded border border-emerald-200 text-[11px] font-medium">
              <span>Status: <strong>{stockStatusLabels[stockStatusFilter] || stockStatusFilter}</strong></span>
              <button type="button" onClick={() => setStockStatusFilter('All')} className="hover:text-rose-600 cursor-pointer">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {unitFilter !== 'All' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-900 rounded border border-blue-200 text-[11px] font-medium">
              <span>Unit: <strong>{unitFilter}</strong></span>
              <button type="button" onClick={() => setUnitFilter('All')} className="hover:text-rose-600 cursor-pointer">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {supplierFilter !== 'All' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 text-amber-900 rounded border border-amber-200 text-[11px] font-medium">
              <span>Supplier: <strong>{supplierFilter}</strong></span>
              <button type="button" onClick={() => setSupplierFilter('All')} className="hover:text-rose-600 cursor-pointer">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {sortBy !== 'latest' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-neutral-100 text-neutral-800 rounded border border-neutral-200 text-[11px] font-medium">
              <span>Sort: <strong>{sortLabels[sortBy] || sortBy}</strong></span>
              <button type="button" onClick={() => setSortBy('latest')} className="hover:text-rose-600 cursor-pointer">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          <button
            type="button"
            onClick={resetAllFilters}
            className="text-[11px] text-rose-600 hover:underline font-medium ml-auto cursor-pointer"
          >
            Clear All
          </button>
        </div>
      )}

      {/* Raw Materials Table */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-center min-w-[900px]">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 font-semibold text-neutral-600 whitespace-nowrap">
                <th className="p-3 text-center">Material &amp; SKU</th>
                <th className="p-3 text-center">Category &amp; Location</th>
                <th className="p-3 text-center">Opening Stock</th>
                <th className="p-3 text-center">Purchases</th>
                <th className="p-3 text-center">Consumed</th>
                <th className="p-3 text-center font-bold text-neutral-900">Current Stock</th>
                <th className="p-3 text-center">Reserved</th>
                <th className="p-3 text-center">Avail. to Use</th>
                <th className="p-3 text-center">Reorder Alert</th>
                <th className="p-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 whitespace-nowrap">
              {filteredMaterials.map(rm => {
                const isBelowReorder = rm.currentStock <= rm.reorderLevel;
                const freeToUse = Math.max(0, rm.currentStock - rm.reservedStock);

                return (
                  <tr key={rm.id} className="hover:bg-neutral-50/70 transition-colors">
                    <td className="p-3 text-center">
                      <div className="font-bold text-neutral-900">{rm.materialName}</div>
                      <div className="mt-1">
                        <span className="inline-block bg-neutral-100 border border-neutral-200/80 px-1.5 py-0.5 rounded text-[10px] font-mono text-neutral-600">
                          {rm.sku}
                        </span>
                      </div>
                    </td>
                    <td className="p-3 text-center">
                      <div className="text-neutral-700">{rm.category}</div>
                      <div className="text-[10px] text-neutral-400">{rm.storageLocation}</div>
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums text-neutral-500">
                      {rm.openingStock} {rm.unit}
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums text-emerald-700">
                      {rm.totalPurchases} {rm.unit}
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums text-neutral-600">
                      {rm.totalConsumption} {rm.unit}
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums font-bold text-sm text-neutral-900">
                      {rm.currentStock} {rm.unit}
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums text-neutral-500">
                      {rm.reservedStock} {rm.unit}
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums font-semibold text-emerald-800">
                      {freeToUse.toFixed(1)} {rm.unit}
                    </td>
                    <td className="p-3 text-center">
                      {isBelowReorder ? (
                        <span className="inline-flex items-center justify-center gap-1 text-[10px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                          <AlertTriangle className="w-3 h-3" />
                          <span>Reorder (Min {rm.minimumStock})</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center gap-1 text-[10px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Adequate</span>
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => setEditingRM(rm)}
                          title="Edit"
                          className="p-1 bg-white border border-neutral-300 hover:bg-neutral-100 rounded text-neutral-700 cursor-pointer"
                        >
                          <Edit className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => setDeletingRMId(rm.id)}
                          title="Delete"
                          className="p-1 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredMaterials.length === 0 && (
                <tr>
                  <td colSpan={10} className="p-8 text-center text-neutral-500">
                    {isFilterActive || searchTerm ? (
                      <>
                        <p className="mb-2 text-xs">No raw materials match the current filters.</p>
                        <button
                          type="button"
                          onClick={resetAllFilters}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-md text-xs font-semibold cursor-pointer shadow-xs"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Clear Filters</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <p className="mb-2 text-xs">No Raw Materials found.</p>
                        <button
                          type="button"
                          onClick={() => { resetRMForm(); setIsAddOpen(true); }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-xs font-semibold cursor-pointer shadow-xs"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add First Raw Material</span>
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Raw Material Modal */}
      {isAddOpen && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setIsAddOpen(false); }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 sm:p-6 overflow-y-auto"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-neutral-200 rounded-xl shadow-xl max-w-lg w-full overflow-hidden text-xs my-auto"
          >
            <div className="flex items-center justify-between p-4 border-b border-neutral-200 bg-neutral-50">
              <div className="font-bold text-neutral-900">Add Raw Material</div>
              <button onClick={() => setIsAddOpen(false)} className="text-neutral-400 hover:text-neutral-600 p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSubmitting(true);
                try {
                  await addRawMaterial({
                    sku: newRM.sku,
                    materialName: newRM.materialName,
                    category: newRM.category,
                    unit: newRM.unit,
                    minimumStock: Number(newRM.minimumStock),
                    maximumStock: Number(newRM.maximumStock),
                    openingStock: Number(newRM.openingStock),
                    averageCost: Number(newRM.averageCost),
                    storageLocation: newRM.storageLocation,
                    primarySupplier: newRM.primarySupplier,
                    reorderLevel: Number(newRM.reorderLevel)
                  });
                  setIsAddOpen(false);
                  resetRMForm();
                } finally {
                  setIsSubmitting(false);
                }
              }}
              className="p-4 space-y-3 max-h-[75vh] overflow-y-auto"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    SKU Code <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newRM.sku}
                    onChange={(e) => setNewRM({ ...newRM, sku: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Material Name <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newRM.materialName}
                    onChange={(e) => setNewRM({ ...newRM, materialName: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Category</label>
                  <CustomSelect
                    value={newRM.category}
                    onChange={(val) => setNewRM({ ...newRM, category: val as any })}
                    options={['Mineral Ore', 'Organic Input', 'Microbial', 'Chemical & Additive', 'Packaging', 'Consumable']}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Unit</label>
                  <CustomSelect
                    value={newRM.unit}
                    onChange={(val) => setNewRM({ ...newRM, unit: val as RawMaterial['unit'] })}
                    options={unitOptions}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Opening Stock</label>
                  <input
                    type="number"
                    value={newRM.openingStock}
                    onChange={(e) => setNewRM({ ...newRM, openingStock: Number(e.target.value) })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Min Stock</label>
                  <input
                    type="number"
                    value={newRM.minimumStock}
                    onChange={(e) => setNewRM({ ...newRM, minimumStock: Number(e.target.value) })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Avg Cost (₹)</label>
                  <input
                    type="number"
                    value={newRM.averageCost}
                    onChange={(e) => setNewRM({ ...newRM, averageCost: Number(e.target.value) })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
                <button type="button" onClick={() => setIsAddOpen(false)} className="px-3 py-1.5 bg-white border border-neutral-300 rounded text-xs font-medium cursor-pointer">Cancel</button>
                <button type="submit" disabled={isSubmitting} className="px-3 py-1.5 bg-neutral-900 text-white rounded text-xs font-semibold cursor-pointer">
                  {isSubmitting ? 'Saving...' : 'Add Material'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Raw Material Modal */}
      {editingRM && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setEditingRM(null); }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 sm:p-6 overflow-y-auto"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-neutral-200 rounded-xl shadow-xl max-w-lg w-full overflow-hidden text-xs my-auto"
          >
            <div className="flex items-center justify-between p-4 border-b border-neutral-200 bg-neutral-50">
              <div className="font-bold text-neutral-900">Edit Material: {editingRM.sku}</div>
              <button onClick={() => setEditingRM(null)} className="text-neutral-400 hover:text-neutral-600 p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSubmitting(true);
                try {
                  await updateRawMaterial(editingRM.id, editingRM);
                  setEditingRM(null);
                } finally {
                  setIsSubmitting(false);
                }
              }}
              className="p-4 space-y-3 max-h-[75vh] overflow-y-auto"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    SKU Code <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editingRM.sku}
                    onChange={(e) => setEditingRM({ ...editingRM, sku: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Material Name <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editingRM.materialName}
                    onChange={(e) => setEditingRM({ ...editingRM, materialName: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Storage Location</label>
                  <input
                    type="text"
                    value={editingRM.storageLocation}
                    onChange={(e) => setEditingRM({ ...editingRM, storageLocation: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Avg Cost (₹)</label>
                  <input
                    type="number"
                    value={editingRM.averageCost}
                    onChange={(e) => setEditingRM({ ...editingRM, averageCost: Number(e.target.value) })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Unit</label>
                  <CustomSelect
                    value={editingRM.unit}
                    onChange={(val) => setEditingRM({ ...editingRM, unit: val as RawMaterial['unit'] })}
                    options={unitOptions}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Reorder Level</label>
                  <input
                    type="number"
                    value={editingRM.reorderLevel}
                    onChange={(e) => setEditingRM({ ...editingRM, reorderLevel: Number(e.target.value) })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
                <button type="button" onClick={() => setEditingRM(null)} className="px-3 py-1.5 bg-white border border-neutral-300 rounded text-xs font-medium cursor-pointer">Cancel</button>
                <button type="submit" disabled={isSubmitting} className="px-3 py-1.5 bg-neutral-900 text-white rounded text-xs font-semibold cursor-pointer">
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Raw Material Confirm Modal */}
      <ConfirmModal
        isOpen={Boolean(deletingRMId)}
        title="Delete Raw Material"
        message="Are you sure you want to delete this raw material record from Firestore?"
        confirmText="Delete Material"
        isDangerous={true}
        isLoading={isSubmitting}
        onClose={() => setDeletingRMId(null)}
        onConfirm={async () => {
          if (!deletingRMId) return;
          const id = deletingRMId;
          setDeletingRMId(null);
          await deleteRawMaterial(id);
        }}
      />
    </div>
  );
};
