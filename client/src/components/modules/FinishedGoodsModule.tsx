import React, { useState, useEffect } from 'react';
import { 
  PackageCheck, 
  Boxes, 
  Search, 
  Truck, 
  CheckCircle2, 
  AlertTriangle,
  ArrowRight,
  Sparkles,
  Plus,
  Edit,
  Trash2,
  X
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { FinishedProduct } from '../../types/erp';
import { ConfirmModal } from '../modals/ConfirmModal';
import { ModuleHeader } from '../common/ModuleHeader';
import { CustomSelect } from '../common/CustomSelect';
import { sortByLatest } from '../../utils/sortUtils';

export const FinishedGoodsModule: React.FC = () => {
  const { 
    products, 
    productionBatches, 
    setActiveModule,
    setIsDemoRunnerOpen,
    addProduct,
    updateProduct,
    deleteProduct
  } = useERP();

  const [searchTerm, setSearchTerm] = useState('');

  // Modal state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<(Omit<FinishedProduct, 'currentStockMT' | 'reservedStockMT'> & { currentStockMT?: number | string; reservedStockMT?: number | string }) | null>(null);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isAddOpen) setIsAddOpen(false);
        if (editingProduct) setEditingProduct(null);
        if (deletingProductId) setDeletingProductId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAddOpen, editingProduct, deletingProductId]);

  // Helper to compute next auto-incremented SKU code starting from FG-1
  const getNextFGSku = (items: FinishedProduct[]): string => {
    const existingSkus = new Set(items.map(p => (p.sku || '').trim().toUpperCase()));
    let maxNum = 0;
    for (const item of items) {
      if (item.sku) {
        const match = item.sku.trim().match(/^FG-(\d+)$/i);
        if (match) {
          const val = parseInt(match[1], 10);
          if (!isNaN(val) && val < 1000 && val > maxNum) {
            maxNum = val;
          }
        }
      }
    }
    let nextNum = maxNum + 1;
    while (existingSkus.has(`FG-${nextNum}`)) {
      nextNum++;
    }
    return `FG-${nextNum}`;
  };

  // New product state
  const [newProd, setNewProd] = useState<{
    sku: string;
    productName: string;
    category: FinishedProduct['category'];
    unit: FinishedProduct['unit'];
    sellingPricePerMT: number | string;
    standardCostPerMT: number | string;
    minimumStockMT: number | string;
    maximumStockMT: number | string;
    packagingType: FinishedProduct['packagingType'];
    storageLocation: string;
    taxRate: number;
    hsnCode: string;
    description: string;
    physicalStockMT: number | string;
    reservedStockMT: number | string;
  }>(() => ({
    sku: getNextFGSku(products),
    productName: '',
    category: 'Granules',
    unit: 'MT',
    sellingPricePerMT: '',
    standardCostPerMT: '',
    minimumStockMT: '',
    maximumStockMT: '',
    packagingType: '50kg HDPE Woven Bag',
    storageLocation: '',
    taxRate: 5,
    hsnCode: '',
    description: '',
    physicalStockMT: '',
    reservedStockMT: ''
  }));

  const resetNewProdForm = () => {
    setNewProd({
      sku: getNextFGSku(products),
      productName: '',
      category: 'Granules',
      unit: 'MT',
      sellingPricePerMT: '',
      standardCostPerMT: '',
      minimumStockMT: '',
      maximumStockMT: '',
      packagingType: '50kg HDPE Woven Bag',
      storageLocation: '',
      taxRate: 5,
      hsnCode: '',
      description: '',
      physicalStockMT: '',
      reservedStockMT: ''
    });
  };

  // Auto-generate fresh auto-incremented SKU when modal opens
  useEffect(() => {
    if (isAddOpen) {
      setNewProd(prev => ({
        ...prev,
        sku: getNextFGSku(products)
      }));
    }
  }, [isAddOpen, products]);

  const filteredProducts = sortByLatest(products.filter(p => 
    p.productName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.category.toLowerCase().includes(searchTerm.toLowerCase())
  ));

  const totalFinishedValuation = products.reduce((acc, curr) => 
    acc + ((Number(curr.currentStockMT) || 0) * (Number(curr.standardCostPerMT) || 0)), 0
  );

  const totalFreeStockMT = products.reduce((acc, curr) => 
    acc + Math.max(0, (Number(curr.currentStockMT) || 0) - (Number(curr.reservedStockMT) || 0)), 0
  );

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <ModuleHeader>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-neutral-900">
              Finished Goods Inventory &amp; Available Stock
            </h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono">
              ₹{totalFinishedValuation.toLocaleString('en-IN')} Stock Value
            </span>
          </div>
          <p className="text-xs text-neutral-500 mt-0.5">
            Completed batches immediately become Available for Sale. Manage warehouse bays, packaging bags, and dispatch reservations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => { resetNewProdForm(); setIsAddOpen(true); }}
            className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Product</span>
          </button>
          <button
            onClick={() => setActiveModule('CRM & Sales')}
            className="px-3.5 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <span>View Sales Orders</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </ModuleHeader>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="bg-white p-3 rounded-lg border border-neutral-200">
          <div className="text-neutral-500 text-[11px]">Total Physical Stock</div>
          <div className="font-bold text-base font-mono text-neutral-900 mt-1">
            {(products.reduce((acc, curr) => acc + (Number(curr.currentStockMT) || 0), 0)).toFixed(1)} MT
          </div>
          <div className="text-[10px] text-neutral-400">Warehouse Bays 1-5</div>
        </div>

        <div className="bg-white p-3 rounded-lg border border-neutral-200">
          <div className="text-neutral-500 text-[11px]">Free / Available for Sale</div>
          <div className="font-bold text-base font-mono text-emerald-700 mt-1">
            {totalFreeStockMT.toFixed(1)} MT
          </div>
          <div className="text-[10px] text-emerald-600">Ready for immediate booking</div>
        </div>

        <div className="bg-white p-3 rounded-lg border border-neutral-200">
          <div className="text-neutral-500 text-[11px]">Committed / Reserved</div>
          <div className="font-bold text-base font-mono text-amber-800 mt-1">
            {(products.reduce((acc, curr) => acc + (Number(curr.reservedStockMT) || 0), 0)).toFixed(1)} MT
          </div>
          <div className="text-[10px] text-neutral-400">Allocated to confirmed orders</div>
        </div>

        <div className="bg-white p-3 rounded-lg border border-neutral-200">
          <div className="text-neutral-500 text-[11px]">Certified Batches in Stock</div>
          <div className="font-bold text-base font-mono text-neutral-900 mt-1">
            {productionBatches.filter(b => (b.status || 'In Stock') === 'In Stock').length} Batches
          </div>
          <div className="text-[10px] text-neutral-400">Complete lot traceability</div>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-2xs">
        <div className="p-3 bg-neutral-50 border-b border-neutral-200 flex justify-between items-center">
          <span className="font-semibold text-xs text-neutral-700">Finished Goods Master &amp; Warehouse Bays</span>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2" />
            <input
              type="text"
              placeholder="Search product..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="text-xs pl-8 pr-3 py-1 bg-white border border-neutral-200 rounded-md w-56 outline-none text-neutral-800"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-center min-w-[1050px]">
            <thead>
              <tr className="bg-neutral-50/50 border-b border-neutral-200 font-semibold text-neutral-600">
                <th className="text-center p-3 whitespace-nowrap min-w-[240px]">Product Name &amp; SKU</th>
                <th className="text-center p-3 whitespace-nowrap min-w-[110px]">Category</th>
                <th className="text-center p-3 whitespace-nowrap min-w-[130px]">Storage Bay</th>
                <th className="p-3 text-center whitespace-nowrap min-w-[110px]">Physical Stock</th>
                <th className="p-3 text-center whitespace-nowrap min-w-[90px]">Reserved</th>
                <th className="p-3 text-center font-bold text-emerald-800 whitespace-nowrap min-w-[120px]">Available to Sell</th>
                <th className="p-3 text-center whitespace-nowrap min-w-[110px]">Selling Price</th>
                <th className="text-center p-3 whitespace-nowrap min-w-[110px]">Status</th>
                <th className="p-3 text-center whitespace-nowrap min-w-[80px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filteredProducts.map(p => {
                const currentStock = typeof p.currentStockMT === 'number' ? p.currentStockMT : (Number(p.currentStockMT) || 0);
                const reservedStock = typeof p.reservedStockMT === 'number' ? p.reservedStockMT : (Number(p.reservedStockMT) || 0);
                const freeStock = Math.max(0, currentStock - reservedStock);
                const isLow = currentStock <= (Number(p.minimumStockMT) || 0);

                return (
                  <tr key={p.id} className="hover:bg-neutral-50/70 transition-colors">
                    <td className="text-center p-3 whitespace-nowrap">
                      <div className="font-bold text-neutral-900">{p.productName}</div>
                      <div className="text-[10px] text-neutral-400 font-mono">{p.sku} · HSN: {p.hsnCode}</div>
                    </td>
                    <td className="text-center p-3 text-neutral-700 whitespace-nowrap">{p.category}</td>
                    <td className="text-center p-3 text-neutral-700 font-medium whitespace-nowrap">{p.storageLocation}</td>
                    <td className="p-3 text-center font-mono tabular-nums font-bold text-neutral-900 whitespace-nowrap">
                      {currentStock.toFixed(1)} {p.unit || 'MT'}
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums text-neutral-500 whitespace-nowrap">
                      {reservedStock.toFixed(1)} {p.unit || 'MT'}
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums font-bold text-sm text-emerald-700 whitespace-nowrap">
                      {freeStock.toFixed(1)} {p.unit || 'MT'}
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums whitespace-nowrap">
                      ₹{p.sellingPricePerMT.toLocaleString('en-IN')}/{p.unit || 'MT'}
                    </td>
                    <td className="text-center p-3 whitespace-nowrap">
                      {isLow ? (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-rose-100 text-rose-800 whitespace-nowrap inline-block">
                          Low Stock
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 whitespace-nowrap inline-block">
                          Buffer Ready
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1"> 
                        <button
                          onClick={() => setEditingProduct({
                            ...p,
                            currentStockMT: typeof p.currentStockMT === 'number' ? p.currentStockMT : (Number(p.currentStockMT) || 0),
                            reservedStockMT: typeof p.reservedStockMT === 'number' ? p.reservedStockMT : (Number(p.reservedStockMT) || 0),
                          })}
                          title="Edit"
                          className="p-1 bg-white border border-neutral-300 hover:bg-neutral-100 rounded text-neutral-700 cursor-pointer"
                        >
                          <Edit className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => setDeletingProductId(p.id)}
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
              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-neutral-500">
                    <p className="mb-2 text-xs">No Finished Products found.</p>
                    <button
                      type="button"
                      onClick={() => { resetNewProdForm(); setIsAddOpen(true); }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-xs font-semibold cursor-pointer shadow-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add First Finished Product</span>
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Product Modal */}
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
              <div className="font-bold text-neutral-900">Add Finished Product</div>
              <button onClick={() => setIsAddOpen(false)} className="text-neutral-400 hover:text-neutral-600 p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSubmitting(true);
                try {
                  await addProduct({
                    sku: newProd.sku,
                    productName: newProd.productName,
                    category: newProd.category,
                    unit: newProd.unit,
                    sellingPricePerMT: Number(newProd.sellingPricePerMT),
                    standardCostPerMT: Number(newProd.standardCostPerMT),
                    minimumStockMT: Number(newProd.minimumStockMT),
                    maximumStockMT: Number(newProd.maximumStockMT),
                    packagingType: newProd.packagingType,
                    storageLocation: newProd.storageLocation,
                    taxRate: Number(newProd.taxRate),
                    hsnCode: newProd.hsnCode,
                    description: newProd.description,
                    currentStockMT: Math.max(0, parseFloat(String(newProd.physicalStockMT)) || 0),
                    reservedStockMT: Math.max(0, parseFloat(String(newProd.reservedStockMT)) || 0)
                  });
                  resetNewProdForm();
                  setIsAddOpen(false);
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
                    value={newProd.sku}
                    onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Product Name <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newProd.productName}
                    onChange={(e) => setNewProd({ ...newProd, productName: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Category</label>
                  <CustomSelect
                    value={newProd.category}
                    onChange={(val) => setNewProd({ ...newProd, category: val as any })}
                    options={['Granules', 'Bio-Fertilizer', 'Organic', 'Powder', 'Mineral']}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Unit</label>
                  <CustomSelect
                    value={newProd.unit}
                    onChange={(val) => setNewProd({ ...newProd, unit: val as FinishedProduct['unit'] })}
                    options={['MT', 'KG', 'Bags', 'Liters', 'Units', 'NOS']}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Selling Price / {newProd.unit || 'MT'} (₹)
                  </label>
                  <input
                    type="number"
                    value={newProd.sellingPricePerMT}
                    onChange={(e) => setNewProd({ ...newProd, sellingPricePerMT: e.target.value === '' ? '' : Number(e.target.value) })}
                    placeholder="e.g. 6500"
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">HSN Code</label>
                  <input
                    type="text"
                    value={newProd.hsnCode}
                    onChange={(e) => setNewProd({ ...newProd, hsnCode: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-neutral-600 mb-1">Storage Location</label>
                <input
                  type="text"
                  value={newProd.storageLocation}
                  onChange={(e) => setNewProd({ ...newProd, storageLocation: e.target.value })}
                  className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Physical Stock ({newProd.unit || 'MT'}) <span className="text-neutral-400 font-normal">optional</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={newProd.physicalStockMT}
                    onChange={(e) => setNewProd({ ...newProd, physicalStockMT: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                    placeholder="0.0"
                  />
                  <div className="text-[10px] text-neutral-400 mt-0.5">Current physical inventory in warehouse</div>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Reserved Stock ({newProd.unit || 'MT'}) <span className="text-neutral-400 font-normal">optional</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={newProd.reservedStockMT}
                    onChange={(e) => setNewProd({ ...newProd, reservedStockMT: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                    placeholder="0.0"
                  />
                  <div className="text-[10px] text-neutral-400 mt-0.5">Allocated to confirmed sales orders</div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
                <button type="button" onClick={() => setIsAddOpen(false)} className="px-3 py-1.5 bg-white border border-neutral-300 rounded text-xs font-medium cursor-pointer">Cancel</button>
                <button type="submit" disabled={isSubmitting} className="px-3 py-1.5 bg-neutral-900 text-white rounded text-xs font-semibold cursor-pointer">
                  {isSubmitting ? 'Saving...' : 'Add Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Product Modal */}
      {editingProduct && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setEditingProduct(null); }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 sm:p-6 overflow-y-auto"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-neutral-200 rounded-xl shadow-xl max-w-lg w-full overflow-hidden text-xs my-auto"
          >
            <div className="flex items-center justify-between p-4 border-b border-neutral-200 bg-neutral-50">
              <div className="font-bold text-neutral-900">Edit Product: {editingProduct.sku}</div>
              <button onClick={() => setEditingProduct(null)} className="text-neutral-400 hover:text-neutral-600 p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSubmitting(true);
                try {
                  await updateProduct(editingProduct.id, {
                    ...editingProduct,
                    currentStockMT: Math.max(0, parseFloat(String(editingProduct.currentStockMT)) || 0),
                    reservedStockMT: Math.max(0, parseFloat(String(editingProduct.reservedStockMT)) || 0)
                  });
                  setEditingProduct(null);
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
                    value={editingProduct.sku}
                    onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Product Name <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editingProduct.productName}
                    onChange={(e) => setEditingProduct({ ...editingProduct, productName: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Category</label>
                  <CustomSelect
                    value={editingProduct.category}
                    onChange={(val) => setEditingProduct({ ...editingProduct, category: val as any })}
                    options={['Granules', 'Bio-Fertilizer', 'Organic', 'Powder', 'Mineral']}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Unit</label>
                  <CustomSelect
                    value={editingProduct.unit || 'MT'}
                    onChange={(val) => setEditingProduct({ ...editingProduct, unit: val as FinishedProduct['unit'] })}
                    options={['MT', 'KG', 'Bags', 'Liters', 'Units', 'NOS']}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Selling Price / {editingProduct.unit || 'MT'} (₹)
                  </label>
                  <input
                    type="number"
                    value={editingProduct.sellingPricePerMT}
                    onChange={(e) => setEditingProduct({ ...editingProduct, sellingPricePerMT: Number(e.target.value) })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Standard Cost / {editingProduct.unit || 'MT'} (₹)
                  </label>
                  <input
                    type="number"
                    value={editingProduct.standardCostPerMT}
                    onChange={(e) => setEditingProduct({ ...editingProduct, standardCostPerMT: Number(e.target.value) })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-neutral-600 mb-1">Storage Location</label>
                <input
                  type="text"
                  value={editingProduct.storageLocation}
                  onChange={(e) => setEditingProduct({ ...editingProduct, storageLocation: e.target.value })}
                  className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Physical Stock ({editingProduct.unit || 'MT'}) <span className="text-neutral-400 font-normal">optional</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editingProduct.currentStockMT ?? ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, currentStockMT: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                    placeholder="0.0"
                  />
                  <div className="text-[10px] text-neutral-400 mt-0.5">Current physical inventory in warehouse</div>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Reserved Stock ({editingProduct.unit || 'MT'}) <span className="text-neutral-400 font-normal">optional</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editingProduct.reservedStockMT ?? ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, reservedStockMT: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                    placeholder="0.0"
                  />
                  <div className="text-[10px] text-neutral-400 mt-0.5">Allocated to confirmed sales orders</div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
                <button type="button" onClick={() => setEditingProduct(null)} className="px-3 py-1.5 bg-white border border-neutral-300 rounded text-xs font-medium cursor-pointer">Cancel</button>
                <button type="submit" disabled={isSubmitting} className="px-3 py-1.5 bg-neutral-900 text-white rounded text-xs font-semibold cursor-pointer">
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      <ConfirmModal
        isOpen={Boolean(deletingProductId)}
        title="Delete Finished Product"
        message="Are you sure you want to delete this finished product record from Firestore?"
        confirmText="Delete Product"
        isDangerous={true}
        isLoading={isSubmitting}
        onClose={() => setDeletingProductId(null)}
        onConfirm={async () => {
          if (!deletingProductId) return;
          const id = deletingProductId;
          setDeletingProductId(null);
          await deleteProduct(id);
        }}
      />
    </div>
  );
};
