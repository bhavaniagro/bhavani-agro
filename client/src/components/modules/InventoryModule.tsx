import React, { useState, useEffect } from 'react';
import { 
  Warehouse, 
  Boxes, 
  PackageCheck, 
  Layers, 
  Search, 
  AlertTriangle,
  ArrowDownUp,
  Download,
  Plus,
  PackagePlus,
  Edit,
  Trash2,
  X
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { RawMaterial } from '../../types/erp';
import { ConfirmModal } from '../modals/ConfirmModal';
import { CustomSelect } from '../common/CustomSelect';
import { ModuleHeader } from '../common/ModuleHeader';
import { sortByLatest } from '../../utils/sortUtils';

export const InventoryModule: React.FC = () => {
  const { 
    rawMaterials, 
    products, 
    productionBatches,
    setActiveModule,
    addRawMaterial,
    updateRawMaterial,
    deleteRawMaterial,
    showToast
  } = useERP();

  const [activeTab, setActiveTab] = useState<'all' | 'raw' | 'finished' | 'packaging' | 'damaged'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Helper to compute next auto-incremented SKU code starting from PKG-1
  const getNextPkgSku = (items: RawMaterial[]): string => {
    const existingSkus = new Set(items.map(m => (m.sku || '').trim().toUpperCase()));
    let maxNum = 0;
    for (const item of items) {
      if (item.sku) {
        const match = item.sku.trim().match(/^PKG-(\d+)$/i);
        if (match) {
          const val = parseInt(match[1], 10);
          if (!isNaN(val) && val < 1000 && val > maxNum) {
            maxNum = val;
          }
        }
      }
    }
    let nextNum = maxNum + 1;
    while (existingSkus.has(`PKG-${nextNum}`)) {
      nextNum++;
    }
    return `PKG-${nextNum}`;
  };

  // Modal states for Packaging Material
  const [isAddPackagingOpen, setIsAddPackagingOpen] = useState(false);
  const [editingPackaging, setEditingPackaging] = useState<RawMaterial | null>(null);
  const [deletingPackagingId, setDeletingPackagingId] = useState<string | null>(null);
  const [stockModalPackaging, setStockModalPackaging] = useState<RawMaterial | null>(null);
  const [addStockQty, setAddStockQty] = useState<number | ''>('');
  const [addStockRate, setAddStockRate] = useState<number | ''>('');
  const [addStockAmount, setAddStockAmount] = useState<number | ''>('');
  const [addStockReference, setAddStockReference] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Add Stock Handlers
  const handleOpenAddStock = (p: RawMaterial) => {
    setStockModalPackaging(p);
    setAddStockQty('');
    const curStock = Number(p.currentStock) || 0;
    const curRate = (p.averageCost && p.averageCost > 0)
      ? p.averageCost
      : (curStock > 0 && p.totalAmount ? Number((p.totalAmount / curStock).toFixed(2)) : 1);
    setAddStockRate(curRate);
    setAddStockAmount('');
    setAddStockReference('');
  };

  const handleAddStockQtyChange = (val: number | '') => {
    setAddStockQty(val);
    if (val !== '' && Number(val) > 0 && addStockRate !== '') {
      setAddStockAmount(Math.round(Number(val) * Number(addStockRate)));
    } else if (val === '') {
      setAddStockAmount('');
    }
  };

  const handleAddStockRateChange = (rateVal: number | '') => {
    setAddStockRate(rateVal);
    if (rateVal !== '' && addStockQty !== '' && Number(addStockQty) > 0) {
      setAddStockAmount(Math.round(Number(addStockQty) * Number(rateVal)));
    } else if (rateVal === '') {
      setAddStockAmount('');
    }
  };

  const handleAddStockAmountChange = (amtVal: number | '') => {
    setAddStockAmount(amtVal);
    if (amtVal !== '' && addStockQty !== '' && Number(addStockQty) > 0) {
      setAddStockRate(Number((Number(amtVal) / Number(addStockQty)).toFixed(2)));
    }
  };

  const handleAddStockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockModalPackaging) return;
    const qty = Number(addStockQty);
    if (!qty || qty <= 0) {
      showToast("Please enter a valid quantity greater than 0", "error");
      return;
    }

    setIsSubmitting(true);
    try {
      const prevStock = Number(stockModalPackaging.currentStock) || 0;
      const newStock = prevStock + qty;
      const prevUnitCost = (stockModalPackaging.averageCost && stockModalPackaging.averageCost > 0)
        ? stockModalPackaging.averageCost
        : (prevStock > 0 && stockModalPackaging.totalAmount ? stockModalPackaging.totalAmount / prevStock : 1);
      const prevTotal = Number((prevStock * prevUnitCost).toFixed(2));
      const addedAmt = addStockAmount !== '' ? Number(addStockAmount) : (addStockRate !== '' ? Math.round(Number(addStockRate) * qty) : Math.round(prevUnitCost * qty));
      const newTotal = Number((prevTotal + addedAmt).toFixed(2));
      const newAvgCost = newStock > 0 ? Number((newTotal / newStock).toFixed(2)) : prevUnitCost;
      const prevPurchases = Number(stockModalPackaging.totalPurchases || 0);

      await updateRawMaterial(stockModalPackaging.id, {
        currentStock: newStock,
        totalPurchases: prevPurchases + qty,
        totalAmount: newTotal,
        averageCost: newAvgCost
      });

      showToast(`Successfully added ${qty.toLocaleString('en-IN')} ${stockModalPackaging.unit} to ${stockModalPackaging.materialName}`, 'success');
      setStockModalPackaging(null);
      setAddStockQty('');
      setAddStockRate('');
      setAddStockAmount('');
      setAddStockReference('');
    } catch (err) {
      console.error("Failed to add packaging stock:", err);
      showToast("Failed to add packaging stock", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Add Packaging Material Form state
  const [newPackaging, setNewPackaging] = useState(() => ({
    sku: getNextPkgSku(rawMaterials),
    materialName: '',
    category: 'Packaging' as RawMaterial['category'],
    unit: 'Bags' as RawMaterial['unit'],
    strength: '',
    packCapacityKg: 40,
    openingStock: 0,
    unitRate: 1 as number | '',
    totalAmount: 0,
    minimumStock: 100,
    reorderLevel: 100
  }));

  const resetPackagingForm = () => {
    setNewPackaging({
      sku: getNextPkgSku(rawMaterials),
      materialName: '',
      category: 'Packaging',
      unit: 'Bags',
      strength: '',
      packCapacityKg: 40,
      openingStock: 0,
      unitRate: 1,
      totalAmount: 0,
      minimumStock: 100,
      reorderLevel: 100
    });
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isAddPackagingOpen) setIsAddPackagingOpen(false);
        if (editingPackaging) setEditingPackaging(null);
        if (deletingPackagingId) setDeletingPackagingId(null);
        if (stockModalPackaging) setStockModalPackaging(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAddPackagingOpen, editingPackaging, deletingPackagingId, stockModalPackaging]);

  const packagingItems = sortByLatest(rawMaterials.filter(r => r.category === 'Packaging'));
  const rawMineralItems = sortByLatest(rawMaterials.filter(r => r.category !== 'Packaging'));

  const filteredPackagingItems = packagingItems.filter(p => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (
      p.materialName.toLowerCase().includes(term) ||
      (p.sku && p.sku.toLowerCase().includes(term)) ||
      (p.strength && p.strength.toLowerCase().includes(term))
    );
  });

  const filteredRawMineralItems = rawMineralItems.filter(r => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (
      r.materialName.toLowerCase().includes(term) ||
      (r.sku && r.sku.toLowerCase().includes(term)) ||
      (r.category && r.category.toLowerCase().includes(term)) ||
      (r.storageLocation && r.storageLocation.toLowerCase().includes(term))
    );
  });

  const filteredProducts = sortByLatest(products).filter(p => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (
      p.productName.toLowerCase().includes(term) ||
      (p.sku && p.sku.toLowerCase().includes(term)) ||
      (p.category && p.category.toLowerCase().includes(term)) ||
      (p.storageLocation && p.storageLocation.toLowerCase().includes(term))
    );
  });

  const rawMineralValuation = rawMineralItems.reduce((acc, curr) => {
    const unitRate = (curr.averageCost && curr.averageCost > 0)
      ? curr.averageCost
      : (curr.currentStock > 0 && curr.totalAmount ? curr.totalAmount / curr.currentStock : 0);
    const amt = curr.totalAmount || (curr.currentStock * unitRate);
    return acc + amt;
  }, 0);

  const packagingValuation = packagingItems.reduce((acc, curr) => {
    const unitRate = (curr.averageCost && curr.averageCost > 0)
      ? curr.averageCost
      : (curr.currentStock > 0 && curr.totalAmount ? curr.totalAmount / curr.currentStock : 1);
    const amt = curr.totalAmount || (curr.currentStock * unitRate);
    return acc + amt;
  }, 0);

  const rawValuation = rawMineralValuation + packagingValuation;
  const finishedValuation = products.reduce((acc, curr) => acc + (curr.currentStockMT * curr.standardCostPerMT), 0);
  const grandValuation = rawValuation + finishedValuation;

  return (
    <div className="space-y-6">
      {/* Header */}
      <ModuleHeader
        tabs={
          <div className="flex items-center justify-between border-b border-neutral-200 pb-2">
            <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg overflow-x-auto">
              <button
                onClick={() => setActiveTab('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTab === 'all' ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Valuation Overview
              </button>
              <button
                onClick={() => setActiveTab('raw')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTab === 'raw' ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Raw Materials ({rawMineralItems.length})
              </button>
              <button
                onClick={() => setActiveTab('finished')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTab === 'finished' ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Finished Goods ({products.length})
              </button>
              <button
                onClick={() => setActiveTab('packaging')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTab === 'packaging' ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Packaging Materials ({packagingItems.length})
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2" />
              <input
                type="text"
                placeholder="Search stock..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="text-xs pl-8 pr-3 py-1 bg-white border border-neutral-200 rounded-md w-48 outline-none text-neutral-800"
              />
            </div>
          </div>
        }
      >
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-neutral-900">
              Unified Inventory &amp; Warehouse Valuation
            </h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono">
              ₹{grandValuation.toLocaleString('en-IN')} Total Plant Stock
            </span>
          </div>
          <p className="text-xs text-neutral-500 mt-0.5">
            Single-pane control across Raw Materials, Finished Goods, Packaging, Consumables, and Damaged/Rejected stock.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              resetPackagingForm();
              setIsAddPackagingOpen(true);
            }}
            className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Packaging Material</span>
          </button>

          <button
            onClick={() => setActiveModule('Reports & Analytics')}
            className="px-3.5 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Stock Ledger</span>
          </button>
        </div>
      </ModuleHeader>

      {/* OVERVIEW STATS */}
      {activeTab === 'all' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-neutral-200 rounded-xl p-4 text-xs space-y-2">
              <div className="text-neutral-500 font-medium">Raw Material Inventory Valuation</div>
              <div className="text-xl font-bold font-mono text-neutral-900">
                ₹{rawMineralValuation.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-neutral-600">
                Ores, lignite, microbial inoculants, binders &amp; chemical additives.
              </div>
              <button
                onClick={() => setActiveTab('raw')}
                className="text-emerald-700 font-semibold text-[11px] hover:underline pt-1 block cursor-pointer"
              >
                View Raw Material Ledger →
              </button>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-4 text-xs space-y-2">
              <div className="text-neutral-500 font-medium">Finished Goods Valuation (At Cost)</div>
              <div className="text-xl font-bold font-mono text-neutral-900">
                ₹{finishedValuation.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-neutral-600">
                Bentonite granules, dolomite, organic manure &amp; bio-NPK bags.
              </div>
              <button
                onClick={() => setActiveTab('finished')}
                className="text-emerald-700 font-semibold text-[11px] hover:underline pt-1 block cursor-pointer"
              >
                View Finished Goods Ledger →
              </button>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-4 text-xs space-y-2">
              <div className="text-neutral-500 font-medium">Packaging Stock &amp; Valuation</div>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-bold font-mono text-neutral-900">
                  {packagingItems.reduce((acc, curr) => acc + curr.currentStock, 0).toLocaleString('en-IN')} Units
                </span>
                <span className="text-xs font-mono font-semibold text-emerald-700">
                  (₹{packagingValuation.toLocaleString('en-IN')})
                </span>
              </div>
              <div className="text-[11px] text-neutral-600">
                50kg HDPE printed bags, 25kg paper bags, liners &amp; thread cones.
              </div>
              <div className="flex items-center justify-between pt-1">
                <button
                  onClick={() => setActiveTab('packaging')}
                  className="text-emerald-700 font-semibold text-[11px] hover:underline block cursor-pointer"
                >
                  View Packaging Store →
                </button>
                <button
                  onClick={() => {
                    resetPackagingForm();
                    setIsAddPackagingOpen(true);
                  }}
                  className="text-neutral-700 hover:text-emerald-800 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Material</span>
                </button>
              </div>
            </div>
          </div>

          {/* Quick Valuation Table */}
          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-2xs">
            <div className="p-3 bg-neutral-50 border-b border-neutral-200 font-semibold text-xs text-neutral-700 flex items-center justify-between">
              <span>Plant Inventory &amp; Valuation Breakdown</span>
              <span className="text-[11px] font-mono font-normal text-neutral-500">
                Total: {filteredProducts.length + filteredRawMineralItems.length + filteredPackagingItems.length} items
              </span>
            </div>
            <table className="w-full text-xs text-center">
              <thead>
                <tr className="bg-neutral-50/50 border-b border-neutral-200 font-semibold text-neutral-600">
                  <th className="text-center p-3">Item / Product Name</th>
                  <th className="text-center p-3">Type</th>
                  <th className="p-3 text-center">Physical Quantity</th>
                  <th className="p-3 text-center">Unit Cost</th>
                  <th className="p-3 text-center">Total Valuation (₹)</th>
                  <th className="text-center p-3">Location</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {/* 1. Finished Goods */}
                {filteredProducts.map(p => (
                  <tr key={`fg-${p.id}`} className="hover:bg-neutral-50/50">
                    <td className="text-center p-3 font-semibold text-neutral-900">{p.productName}</td>
                    <td className="text-center p-3 text-neutral-600">
                      <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-medium border border-blue-200">
                        Finished Goods
                      </span>
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums font-semibold">
                      {p.currentStockMT} {p.unit || 'MT'}
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums">
                      ₹{p.standardCostPerMT.toLocaleString('en-IN')}
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums font-bold text-neutral-900">
                      ₹{(p.currentStockMT * p.standardCostPerMT).toLocaleString('en-IN')}
                    </td>
                    <td className="text-center p-3 text-neutral-600">{p.storageLocation || 'Warehouse'}</td>
                  </tr>
                ))}

                {/* 2. Raw Materials */}
                {filteredRawMineralItems.map(r => (
                  <tr key={`rm-${r.id}`} className="hover:bg-neutral-50/50">
                    <td className="text-center p-3 font-semibold text-neutral-900">{r.materialName}</td>
                    <td className="text-center p-3 text-neutral-600">
                      <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 text-[10px] font-medium border border-amber-200">
                        Raw Material
                      </span>
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums font-semibold">
                      {r.currentStock} {r.unit}
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums">
                      ₹{r.averageCost.toLocaleString('en-IN')}
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums font-bold text-neutral-900">
                      ₹{(r.totalAmount || (r.currentStock * r.averageCost)).toLocaleString('en-IN')}
                    </td>
                    <td className="text-center p-3 text-neutral-600">{r.storageLocation || 'Raw Stores'}</td>
                  </tr>
                ))}

                {/* 3. Packaging Materials */}
                {filteredPackagingItems.map(pkg => {
                  const unitRate = (pkg.averageCost && pkg.averageCost > 0)
                    ? pkg.averageCost
                    : (pkg.currentStock > 0 && pkg.totalAmount ? Number((pkg.totalAmount / pkg.currentStock).toFixed(2)) : 1);
                  const totalAmt = pkg.totalAmount || Number((pkg.currentStock * unitRate).toFixed(2));

                  return (
                    <tr key={`pkg-${pkg.id}`} className="hover:bg-neutral-50/50">
                      <td className="text-center p-3 font-semibold text-neutral-900">
                        <div>{pkg.materialName}</div>
                        {pkg.sku && <div className="text-[10px] font-mono text-neutral-400">{pkg.sku}</div>}
                      </td>
                      <td className="text-center p-3 text-neutral-600">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10px] font-medium border border-emerald-200">
                          Packaging Material
                        </span>
                      </td>
                      <td className="p-3 text-center font-mono tabular-nums font-semibold text-emerald-900">
                        {pkg.currentStock.toLocaleString('en-IN')} {pkg.unit}
                      </td>
                      <td className="p-3 text-center font-mono tabular-nums">
                        ₹{unitRate.toLocaleString('en-IN')}
                      </td>
                      <td className="p-3 text-center font-mono tabular-nums font-bold text-neutral-900">
                        ₹{totalAmt.toLocaleString('en-IN')}
                      </td>
                      <td className="text-center p-3 text-neutral-600">{pkg.storageLocation || 'Packaging Shed'}</td>
                    </tr>
                  );
                })}

                {filteredProducts.length === 0 && filteredRawMineralItems.length === 0 && filteredPackagingItems.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-neutral-500">
                      <p className="text-xs">No inventory items found.</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* RAW MATERIALS TAB */}
      {activeTab === 'raw' && (
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-2xs">
          <table className="w-full text-xs text-center">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 font-semibold text-neutral-600">
                <th className="text-center p-3">Material Name &amp; SKU</th>
                <th className="text-center p-3">Storage Location</th>
                <th className="p-3 text-center">Current Stock</th>
                <th className="p-3 text-center">Average Cost</th>
                <th className="p-3 text-center font-bold text-neutral-900">Valuation</th>
                <th className="text-center p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filteredRawMineralItems.map(r => (
                <tr key={r.id} className="hover:bg-neutral-50/50">
                  <td className="text-center p-3">
                    <div className="font-semibold text-neutral-900">{r.materialName}</div>
                    <div className="text-[10px] text-neutral-400 font-mono">{r.sku}</div>
                  </td>
                  <td className="text-center p-3 text-neutral-700">{r.storageLocation}</td>
                  <td className="p-3 text-center font-mono tabular-nums font-bold text-neutral-900">
                    {r.currentStock} {r.unit}
                  </td>
                  <td className="p-3 text-center font-mono tabular-nums">₹{r.averageCost}</td>
                  <td className="p-3 text-center font-mono tabular-nums font-bold">
                    ₹{(r.totalAmount || (r.currentStock * r.averageCost)).toLocaleString('en-IN')}
                  </td>
                  <td className="text-center p-3">
                    {r.currentStock <= r.reorderLevel ? (
                      <span className="text-[10px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded">
                        Below Reorder
                      </span>
                    ) : (
                      <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-medium">
                        Normal
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {filteredRawMineralItems.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-neutral-500">
                    <p className="text-xs">No raw mineral inventory found.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* FINISHED GOODS TAB */}
      {activeTab === 'finished' && (
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-2xs">
          <table className="w-full text-xs text-center">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 font-semibold text-neutral-600">
                <th className="text-center p-3">Finished Product</th>
                <th className="text-center p-3">Warehouse Bay</th>
                <th className="p-3 text-center">Physical Stock</th>
                <th className="p-3 text-center">Reserved</th>
                <th className="p-3 text-center font-bold text-emerald-800">Available to Sell</th>
                <th className="p-3 text-center font-bold text-neutral-900">Valuation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filteredProducts.map(p => (
                <tr key={p.id} className="hover:bg-neutral-50/50">
                  <td className="text-center p-3 font-semibold text-neutral-900">{p.productName}</td>
                  <td className="text-center p-3 text-neutral-700">{p.storageLocation}</td>
                  <td className="p-3 text-center font-mono tabular-nums font-bold text-neutral-900">
                    {p.currentStockMT} {p.unit || 'MT'}
                  </td>
                  <td className="p-3 text-center font-mono tabular-nums text-neutral-500">
                    {p.reservedStockMT} {p.unit || 'MT'}
                  </td>
                  <td className="p-3 text-center font-mono tabular-nums font-bold text-emerald-700">
                    {(p.currentStockMT - p.reservedStockMT).toFixed(1)} {p.unit || 'MT'}
                  </td>
                  <td className="p-3 text-center font-mono tabular-nums font-bold">
                    ₹{(p.currentStockMT * p.standardCostPerMT).toLocaleString('en-IN')}
                  </td>
                </tr>
              ))}
              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-neutral-500">
                    <p className="text-xs">No finished goods inventory found.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* PACKAGING TAB */}
      {activeTab === 'packaging' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-neutral-50 p-3 rounded-lg border border-neutral-200">
            <div>
              <div className="font-semibold text-neutral-800 text-xs">
                Packaging Material Stores &amp; Stock Ledger
              </div>
              <div className="text-[11px] text-neutral-500">
                Track bags, liners, rolls, adhesives, strapping, and packing consumables.
              </div>
            </div>
            <button
              onClick={() => {
                resetPackagingForm();
                setIsAddPackagingOpen(true);
              }}
              className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Packaging Material</span>
            </button>
          </div>

          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-2xs">
            <table className="w-full text-xs text-center">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 font-semibold text-neutral-600">
                  <th className="text-center p-3">Packaging Material</th>
                  <th className="text-center p-3">Strength</th>
                  <th className="text-center p-3">Capacity</th>
                  <th className="p-3 text-center">Current Stock</th>
                  <th className="p-3 text-center font-bold text-neutral-900">Total Amount</th>
                  <th className="text-center p-3">Reorder Threshold</th>
                  <th className="p-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredPackagingItems.map(p => {
                  const unitRate = (p.averageCost && p.averageCost > 0)
                    ? p.averageCost
                    : (p.currentStock > 0 && p.totalAmount ? Number((p.totalAmount / p.currentStock).toFixed(2)) : 1);
                  const totalAmt = Number((p.currentStock * unitRate).toFixed(2));
                  const capacityKg = p.packCapacityKg || (p.strength && !isNaN(Number(p.strength)) ? Number(p.strength) : 40);
                  return (
                    <tr key={p.id} className="hover:bg-neutral-50/50 transition-colors">
                      <td className="text-center p-3">
                        <div className="font-semibold text-neutral-900">{p.materialName}</div>
                        <div className="text-[10px] text-neutral-400 font-mono mt-0.5">
                          <span className="bg-neutral-100 px-1 rounded text-neutral-600">{p.sku}</span>
                        </div>
                      </td>
                      <td className="text-center p-3 text-neutral-700 font-medium">
                        {p.strength ? (
                          <span className="bg-neutral-100 px-2 py-0.5 rounded text-neutral-800 font-mono text-[11px]">
                            {p.strength}
                          </span>
                        ) : (
                          <span className="text-neutral-400">—</span>
                        )}
                      </td>
                      <td className="text-center p-3 text-neutral-700 font-medium">
                        {capacityKg ? (
                          <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded font-mono text-[11px]">
                            {capacityKg} KG / {p.unit}
                          </span>
                        ) : (
                          <span className="text-neutral-400">—</span>
                        )}
                      </td>
                      <td className="p-3 text-center font-mono tabular-nums font-bold text-neutral-900">
                        {p.currentStock.toLocaleString('en-IN')} {p.unit}
                      </td>
                      <td className="p-3 text-center font-mono tabular-nums font-bold text-neutral-900">
                        <div>₹{totalAmt.toLocaleString('en-IN')}</div>
                        {p.currentStock > 0 && totalAmt > 0 && (
                          <div className="text-[10px] text-neutral-400 font-normal">
                            (₹{unitRate.toFixed(2)} / {p.unit})
                          </div>
                        )}
                      </td>
                      <td className="text-center p-3">
                        {p.currentStock <= p.minimumStock ? (
                          <span className="text-[10px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 inline-block font-mono">
                            ⚠️ Below Reorder (Min {p.minimumStock} {p.unit})
                          </span>
                        ) : (
                          <span className="text-[10px] text-neutral-600 font-mono">
                            Min {p.minimumStock} {p.unit}
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleOpenAddStock(p)}
                            className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 hover:border-emerald-400 rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                            title={`Add stock for ${p.materialName}`}
                          >
                            <PackagePlus className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Add Stock</span>
                          </button>
                          <button
                            onClick={() => setEditingPackaging(p)}
                            className="p-1 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 rounded cursor-pointer transition-colors"
                            title="Edit packaging material"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeletingPackagingId(p.id)}
                            className="p-1 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded cursor-pointer transition-colors"
                            title="Delete packaging material"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredPackagingItems.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-neutral-500">
                      <p className="text-xs mb-3">No packaging material inventory found.</p>
                      <button
                        onClick={() => {
                          resetPackagingForm();
                          setIsAddPackagingOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-xs font-semibold shadow-xs cursor-pointer transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Packaging Material</span>
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Packaging Material Modal */}
      {isAddPackagingOpen && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setIsAddPackagingOpen(false); }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 sm:p-6 overflow-y-auto"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-neutral-200 rounded-xl shadow-xl max-w-lg w-full overflow-hidden text-xs my-auto animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between p-4 border-b border-neutral-200 bg-neutral-50">
              <div className="flex items-center gap-2">
                <PackageCheck className="w-4 h-4 text-emerald-700" />
                <span className="font-bold text-neutral-900 text-sm">Add New Packaging Material</span>
              </div>
              <button 
                type="button"
                onClick={() => setIsAddPackagingOpen(false)} 
                className="text-neutral-400 hover:text-neutral-600 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSubmitting(true);
                const opStock = Number(newPackaging.openingStock) || 0;
                const rate = newPackaging.unitRate !== '' ? Number(newPackaging.unitRate) : (opStock > 0 ? Number((Number(newPackaging.totalAmount) / opStock).toFixed(4)) : 0);
                const totAmt = Number((opStock * rate).toFixed(2));
                const avgCost = rate;
                try {
                  await addRawMaterial({
                    sku: newPackaging.sku.trim(),
                    materialName: newPackaging.materialName.trim(),
                    category: 'Packaging',
                    unit: newPackaging.unit,
                    strength: newPackaging.strength.trim(),
                    packCapacityKg: Number(newPackaging.packCapacityKg) || 40,
                    totalAmount: totAmt,
                    minimumStock: Number(newPackaging.minimumStock) || 0,
                    maximumStock: (Number(newPackaging.minimumStock) || 0) * 3,
                    openingStock: opStock,
                    averageCost: avgCost,
                    storageLocation: '',
                    primarySupplier: '',
                    reorderLevel: Number(newPackaging.reorderLevel || newPackaging.minimumStock) || 0
                  });
                  setIsAddPackagingOpen(false);
                  resetPackagingForm();
                  setActiveTab('packaging');
                } finally {
                  setIsSubmitting(false);
                }
              }}
              className="p-4 space-y-3 max-h-[80vh] overflow-y-auto"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    SKU Code <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newPackaging.sku}
                    onChange={(e) => setNewPackaging({ ...newPackaging, sku: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                    placeholder="e.g. PKG-1"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Packaging Material Name <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newPackaging.materialName}
                    onChange={(e) => setNewPackaging({ ...newPackaging, materialName: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                    placeholder="e.g. 50kg HDPE Woven Bags"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Packaging Unit</label>
                  <CustomSelect
                    value={newPackaging.unit}
                    onChange={(val) => setNewPackaging({ ...newPackaging, unit: val as any })}
                    options={['Bags', 'Units', 'NOS', 'KG', 'MT', 'Liters']}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Strength</label>
                  <input
                    type="text"
                    value={newPackaging.strength}
                    onChange={(e) => setNewPackaging({ ...newPackaging, strength: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                    placeholder="e.g. 80 GSM, 50 Micron"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Pack Capacity (KG)</label>
                  <input
                    type="number"
                    min="1"
                    value={newPackaging.packCapacityKg}
                    onChange={(e) => setNewPackaging({ ...newPackaging, packCapacityKg: Number(e.target.value) })}
                    onWheel={(e) => e.currentTarget.blur()}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                    placeholder="e.g. 40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Opening Stock</label>
                  <input
                    type="number"
                    min="0"
                    value={newPackaging.openingStock}
                    onChange={(e) => {
                      const val = e.target.value === '' ? '' : Number(e.target.value);
                      const r = newPackaging.unitRate !== '' ? Number(newPackaging.unitRate) : 0;
                      setNewPackaging({
                        ...newPackaging,
                        openingStock: val as any,
                        totalAmount: val !== '' && r > 0 ? Math.round(Number(val) * r) : newPackaging.totalAmount
                      });
                    }}
                    onWheel={(e) => e.currentTarget.blur()}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Unit Rate (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={newPackaging.unitRate}
                    onChange={(e) => {
                      const r = e.target.value === '' ? '' : Number(e.target.value);
                      const st = Number(newPackaging.openingStock) || 0;
                      setNewPackaging({
                        ...newPackaging,
                        unitRate: r,
                        totalAmount: r !== '' && st > 0 ? Math.round(st * Number(r)) : (r === '' ? 0 : newPackaging.totalAmount)
                      });
                    }}
                    onWheel={(e) => e.currentTarget.blur()}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                    placeholder="e.g. 1"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Total Amount (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={newPackaging.totalAmount}
                    onChange={(e) => {
                      const tot = e.target.value === '' ? '' : Number(e.target.value);
                      const st = Number(newPackaging.openingStock) || 0;
                      setNewPackaging({
                        ...newPackaging,
                        totalAmount: tot as any,
                        unitRate: tot !== '' && st > 0 ? Number((Number(tot) / st).toFixed(2)) : newPackaging.unitRate
                      });
                    }}
                    onWheel={(e) => e.currentTarget.blur()}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Min Threshold</label>
                  <input
                    type="number"
                    min="0"
                    value={newPackaging.minimumStock}
                    onChange={(e) => setNewPackaging({ 
                      ...newPackaging, 
                      minimumStock: Number(e.target.value),
                      reorderLevel: Number(e.target.value)
                    })}
                    onWheel={(e) => e.currentTarget.blur()}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                    placeholder="100"
                  />
                </div>
              </div>

              {/* Calculated Unit Rate preview */}
              <div className="p-2.5 bg-neutral-50 border border-neutral-200 rounded-lg flex items-center justify-between text-xs font-medium">
                <span className="text-neutral-600">Calculated Unit Rate:</span>
                <span className="font-mono font-bold text-neutral-900">
                  {Number(newPackaging.openingStock) > 0 && Number(newPackaging.totalAmount) > 0
                    ? `₹${(Number(newPackaging.totalAmount) / Number(newPackaging.openingStock)).toFixed(2)} / ${newPackaging.unit}`
                    : (newPackaging.unitRate !== '' ? `₹${Number(newPackaging.unitRate).toFixed(2)} / ${newPackaging.unit}` : `₹0 / ${newPackaging.unit}`)}
                </span>
              </div>

              {/* Calculated Unit Rate preview */}
              <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-lg flex items-center justify-between text-xs">
                <span className="text-neutral-600 font-medium">Calculated Unit Rate:</span>
                <span className="font-mono font-bold text-neutral-900">
                  {Number(newPackaging.openingStock) > 0 && Number(newPackaging.totalAmount) > 0
                    ? `₹${(Number(newPackaging.totalAmount) / Number(newPackaging.openingStock)).toFixed(2)} / ${newPackaging.unit}`
                    : '₹0 / Unit'}
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
                <button 
                  type="button" 
                  onClick={() => setIsAddPackagingOpen(false)} 
                  className="px-3 py-1.5 bg-white border border-neutral-300 hover:bg-neutral-50 rounded text-xs font-medium cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={isSubmitting} 
                  className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50 transition-colors"
                >
                  {isSubmitting ? 'Saving...' : 'Add Packaging Material'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Packaging Material Modal */}
      {editingPackaging && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setEditingPackaging(null); }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 sm:p-6 overflow-y-auto"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-neutral-200 rounded-xl shadow-xl max-w-lg w-full overflow-hidden text-xs my-auto animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between p-4 border-b border-neutral-200 bg-neutral-50">
              <div className="flex items-center gap-2">
                <Edit className="w-4 h-4 text-neutral-700" />
                <span className="font-bold text-neutral-900 text-sm">Edit Packaging Material: {editingPackaging.sku}</span>
              </div>
              <button 
                type="button"
                onClick={() => setEditingPackaging(null)} 
                className="text-neutral-400 hover:text-neutral-600 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSubmitting(true);
                const curStock = Number(editingPackaging.currentStock) || 0;
                const avgCost = (editingPackaging.averageCost && editingPackaging.averageCost > 0)
                  ? editingPackaging.averageCost
                  : (curStock > 0 && editingPackaging.totalAmount ? Number((Number(editingPackaging.totalAmount) / curStock).toFixed(4)) : 1);
                const totAmt = Number((curStock * avgCost).toFixed(2));
                try {
                  await updateRawMaterial(editingPackaging.id, {
                    sku: editingPackaging.sku,
                    materialName: editingPackaging.materialName,
                    unit: editingPackaging.unit,
                    strength: editingPackaging.strength || '',
                    packCapacityKg: Number(editingPackaging.packCapacityKg) || 40,
                    totalAmount: totAmt,
                    currentStock: curStock,
                    averageCost: avgCost,
                    minimumStock: Number(editingPackaging.minimumStock) || 0,
                    reorderLevel: Number(editingPackaging.minimumStock) || 0
                  });
                  setEditingPackaging(null);
                } finally {
                  setIsSubmitting(false);
                }
              }}
              className="p-4 space-y-3 max-h-[80vh] overflow-y-auto"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    SKU Code <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editingPackaging.sku}
                    onChange={(e) => setEditingPackaging({ ...editingPackaging, sku: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Packaging Material Name <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editingPackaging.materialName}
                    onChange={(e) => setEditingPackaging({ ...editingPackaging, materialName: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Packaging Unit</label>
                  <CustomSelect
                    value={editingPackaging.unit}
                    onChange={(val) => setEditingPackaging({ ...editingPackaging, unit: val as any })}
                    options={['Bags', 'Units', 'NOS', 'KG', 'MT', 'Liters']}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Strength</label>
                  <input
                    type="text"
                    value={editingPackaging.strength || ''}
                    onChange={(e) => setEditingPackaging({ ...editingPackaging, strength: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                    placeholder="e.g. 80 GSM, 50 Micron, 3-Ply"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Pack Capacity (KG)</label>
                  <input
                    type="number"
                    min="1"
                    value={editingPackaging.packCapacityKg ?? 40}
                    onChange={(e) => setEditingPackaging({ ...editingPackaging, packCapacityKg: Number(e.target.value) })}
                    onWheel={(e) => e.currentTarget.blur()}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                    placeholder="e.g. 40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Current Stock</label>
                  <input
                    type="number"
                    min="0"
                    value={editingPackaging.currentStock}
                    onChange={(e) => {
                      const st = e.target.value === '' ? 0 : Number(e.target.value);
                      const cost = editingPackaging.averageCost || (editingPackaging.currentStock > 0 && editingPackaging.totalAmount ? editingPackaging.totalAmount / editingPackaging.currentStock : 1);
                      setEditingPackaging({ 
                        ...editingPackaging, 
                        currentStock: st,
                        totalAmount: Math.round(st * cost)
                      });
                    }}
                    onWheel={(e) => e.currentTarget.blur()}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Unit Cost (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={editingPackaging.averageCost ?? (editingPackaging.currentStock > 0 && editingPackaging.totalAmount ? Number((editingPackaging.totalAmount / editingPackaging.currentStock).toFixed(2)) : 1)}
                    onChange={(e) => {
                      const c = e.target.value === '' ? 0 : Number(e.target.value);
                      const st = Number(editingPackaging.currentStock) || 0;
                      setEditingPackaging({
                        ...editingPackaging,
                        averageCost: c,
                        totalAmount: Math.round(st * c)
                      });
                    }}
                    onWheel={(e) => e.currentTarget.blur()}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Total Amount (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={editingPackaging.totalAmount ?? Math.round(Number(editingPackaging.currentStock || 0) * Number(editingPackaging.averageCost || 0))}
                    onChange={(e) => {
                      const tot = e.target.value === '' ? 0 : Number(e.target.value);
                      const st = Number(editingPackaging.currentStock) || 0;
                      setEditingPackaging({ 
                        ...editingPackaging, 
                        totalAmount: tot,
                        averageCost: st > 0 ? Number((tot / st).toFixed(2)) : editingPackaging.averageCost
                      });
                    }}
                    onWheel={(e) => e.currentTarget.blur()}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Min Threshold</label>
                  <input
                    type="number"
                    min="0"
                    value={editingPackaging.minimumStock}
                    onChange={(e) => setEditingPackaging({ 
                      ...editingPackaging, 
                      minimumStock: Number(e.target.value),
                      reorderLevel: Number(e.target.value)
                    })}
                    onWheel={(e) => e.currentTarget.blur()}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                  />
                </div>
              </div>

              {/* Calculated Unit Rate preview */}
              <div className="p-2.5 bg-neutral-50 border border-neutral-200 rounded-lg flex items-center justify-between text-xs font-medium">
                <span className="text-neutral-600">Calculated Unit Rate:</span>
                <span className="font-mono font-bold text-neutral-900">
                  ₹{(editingPackaging.averageCost || (editingPackaging.currentStock > 0 && editingPackaging.totalAmount ? editingPackaging.totalAmount / editingPackaging.currentStock : 1)).toFixed(2)} / {editingPackaging.unit}
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
                <button 
                  type="button" 
                  onClick={() => setEditingPackaging(null)} 
                  className="px-3 py-1.5 bg-white border border-neutral-300 hover:bg-neutral-50 rounded text-xs font-medium cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={isSubmitting} 
                  className="px-4 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50 transition-colors"
                >
                  {isSubmitting ? 'Saving...' : 'Update Packaging Material'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Stock Modal */}
      {stockModalPackaging && (
        <div 
          onClick={() => setStockModalPackaging(null)} 
          className="fixed inset-0 bg-neutral-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-100"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-neutral-200 rounded-xl shadow-xl max-w-md w-full overflow-hidden text-xs my-auto animate-in fade-in zoom-in-95 duration-150"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between p-4 border-b border-neutral-200 bg-neutral-50">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-emerald-100 text-emerald-800 rounded-md">
                  <PackagePlus className="w-4 h-4 text-emerald-700" />
                </div>
                <div>
                  <h3 className="font-bold text-neutral-900 text-sm">Add Packaging Stock</h3>
                  <p className="text-[11px] text-neutral-500">
                    {stockModalPackaging.materialName} ({stockModalPackaging.sku})
                  </p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setStockModalPackaging(null)} 
                className="text-neutral-400 hover:text-neutral-600 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Current Stock Banner */}
            {(() => {
              const curRate = (stockModalPackaging.averageCost && stockModalPackaging.averageCost > 0)
                ? stockModalPackaging.averageCost
                : (stockModalPackaging.currentStock > 0 && stockModalPackaging.totalAmount ? Number((stockModalPackaging.totalAmount / stockModalPackaging.currentStock).toFixed(2)) : 1);
              const curTotal = Number((stockModalPackaging.currentStock * curRate).toFixed(2));
              return (
                <div className="p-4 bg-emerald-50/50 border-b border-emerald-100 grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 bg-white rounded-lg border border-emerald-200/60 shadow-2xs">
                    <span className="text-[10px] text-neutral-500 block uppercase font-medium">Current Stock</span>
                    <span className="font-mono font-bold text-neutral-900 text-xs">
                      {stockModalPackaging.currentStock.toLocaleString('en-IN')} {stockModalPackaging.unit}
                    </span>
                  </div>
                  <div className="p-2 bg-white rounded-lg border border-emerald-200/60 shadow-2xs">
                    <span className="text-[10px] text-neutral-500 block uppercase font-medium">Total Value</span>
                    <span className="font-mono font-bold text-neutral-900 text-xs">
                      ₹{curTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="p-2 bg-white rounded-lg border border-emerald-200/60 shadow-2xs">
                    <span className="text-[10px] text-neutral-500 block uppercase font-medium">Current Rate</span>
                    <span className="font-mono font-bold text-neutral-900 text-xs">
                      ₹{curRate.toFixed(2)} / {stockModalPackaging.unit}
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* Form */}
            <form onSubmit={handleAddStockSubmit} className="p-4 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-neutral-800 mb-1">
                  Quantity to Add ({stockModalPackaging.unit}) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  autoFocus
                  required
                  value={addStockQty}
                  onChange={(e) => handleAddStockQtyChange(e.target.value === '' ? '' : Number(e.target.value))}
                  onWheel={(e) => e.currentTarget.blur()}
                  placeholder="e.g. 500"
                  className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-lg text-sm font-bold font-mono outline-none focus:border-emerald-600 focus:bg-white text-emerald-950 transition-colors"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Rate (₹ / {stockModalPackaging.unit})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={addStockRate}
                    onChange={(e) => handleAddStockRateChange(e.target.value === '' ? '' : Number(e.target.value))}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="e.g. 25"
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Added Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={addStockAmount}
                    onChange={(e) => handleAddStockAmountChange(e.target.value === '' ? '' : Number(e.target.value))}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="e.g. 12500"
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                  PO / Invoice / Reference (Optional)
                </label>
                <input
                  type="text"
                  value={addStockReference}
                  onChange={(e) => setAddStockReference(e.target.value)}
                  placeholder="e.g. PO-2609-014 or Direct Inward"
                  className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                />
              </div>

              {/* Live Preview Box */}
              {Number(addStockQty) > 0 && (
                <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-lg space-y-1.5 animate-in fade-in">
                  {(() => {
                    const curRate = (stockModalPackaging.averageCost && stockModalPackaging.averageCost > 0)
                      ? stockModalPackaging.averageCost
                      : (stockModalPackaging.currentStock > 0 && stockModalPackaging.totalAmount ? Number((stockModalPackaging.totalAmount / stockModalPackaging.currentStock).toFixed(2)) : 1);
                    const curTotal = stockModalPackaging.currentStock * curRate;
                    const addedAmt = addStockAmount !== '' ? Number(addStockAmount) : (addStockRate !== '' ? Number(addStockRate) * Number(addStockQty) : curRate * Number(addStockQty));
                    const newTotalVal = curTotal + addedAmt;
                    const newStock = stockModalPackaging.currentStock + Number(addStockQty);
                    const newAvgRate = newStock > 0 ? newTotalVal / newStock : curRate;
                    return (
                      <>
                        <div className="flex items-center justify-between text-[11px] text-neutral-600">
                          <span>New Total Stock:</span>
                          <span className="font-mono font-bold text-emerald-800 text-xs">
                            {newStock.toLocaleString('en-IN')} {stockModalPackaging.unit}
                            <span className="ml-1 text-[10px] text-neutral-400 font-normal">
                              (+{Number(addStockQty).toLocaleString('en-IN')})
                            </span>
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-neutral-600">
                          <span>New Total Valuation:</span>
                          <span className="font-mono font-bold text-neutral-900">
                            ₹{Math.round(newTotalVal).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-neutral-600">
                          <span>New Average Rate:</span>
                          <span className="font-mono font-bold text-emerald-800">
                            ₹{newAvgRate.toFixed(2)} / {stockModalPackaging.unit}
                          </span>
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
                <button 
                  type="button" 
                  onClick={() => setStockModalPackaging(null)} 
                  className="px-3 py-1.5 bg-white border border-neutral-300 hover:bg-neutral-50 rounded text-xs font-medium cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={isSubmitting || !addStockQty || Number(addStockQty) <= 0} 
                  className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50 transition-colors flex items-center gap-1.5"
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Adding Stock...' : 'Confirm & Add Stock'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={!!deletingPackagingId}
        title="Delete Packaging Material"
        message="Are you sure you want to delete this packaging material from inventory? This action cannot be undone."
        onConfirm={async () => {
          if (deletingPackagingId) {
            await deleteRawMaterial(deletingPackagingId);
            setDeletingPackagingId(null);
          }
        }}
        onClose={() => setDeletingPackagingId(null)}
      />
    </div>
  );
};
