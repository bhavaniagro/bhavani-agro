import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus,
  ShoppingCart,
  FileCheck,
  Truck,
  Search,
  CheckCircle2,
  AlertTriangle,
  Edit,
  Pencil,
  Trash2,
  X,
  Filter,
  ChevronDown,
  RotateCcw
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ConfirmModal } from '../modals/ConfirmModal';
import { PurchaseOrder, GRN } from '../../types/erp';
import { ModuleHeader } from '../common/ModuleHeader';
import { CustomSelect } from '../common/CustomSelect';
import { Pagination } from '../common/Pagination';
import { sortByLatest } from '../../utils/sortUtils';

export const PurchaseModule: React.FC = () => {
  const {
    purchaseOrders,
    grns,
    suppliers,
    rawMaterials,
    addGRN,
    updatePurchaseOrder,
    deletePurchaseOrder,
    updateGRN,
    deleteGRN,
    setIsQuickAddOpen,
    setQuickAddType,
    setActiveModule
  } = useERP();

  const [activeTab, setActiveTab] = useState<'orders' | 'grn'>('orders');
  const [searchTerm, setSearchTerm] = useState('');

  // Filter states
  const [branchFilter, setBranchFilter] = useState<string>('All');
  const [supplierFilter, setSupplierFilter] = useState<string>('All');
  const [materialFilter, setMaterialFilter] = useState<string>('All');
  const [monthFilter, setMonthFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<string>('latest');
  const [poPage, setPoPage] = useState<number>(1);
  const [poPageSize, setPoPageSize] = useState<number>(25);
  const [grnPage, setGrnPage] = useState<number>(1);
  const [grnPageSize, setGrnPageSize] = useState<number>(25);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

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

  // GRN Creation State
  const [showGRNModal, setShowGRNModal] = useState(false);
  const [isManualGRN, setIsManualGRN] = useState(false);
  const [selectedPO, setSelectedPO] = useState<any | null>(null);
  const [manualSupplierId, setManualSupplierId] = useState('');
  const [manualMaterialId, setManualMaterialId] = useState('');
  const [receivedQty, setReceivedQty] = useState<number | string>('');
  const [orderedQty, setOrderedQty] = useState<number | string>('');
  const [isOrderCompleted, setIsOrderCompleted] = useState(true);
  const [vehicleNo, setVehicleNo] = useState('');
  const [supplierBatch, setSupplierBatch] = useState('');

  // PO Edit/Delete state
  const [editingPO, setEditingPO] = useState<PurchaseOrder | null>(null);
  const [deletingPO, setDeletingPO] = useState<PurchaseOrder | null>(null);
  const [editPOSupplierName, setEditPOSupplierName] = useState('');
  const [editPOMaterialName, setEditPOMaterialName] = useState('');
  const [editPOQuantity, setEditPOQuantity] = useState(0);
  const [editPORate, setEditPORate] = useState(0);
  const [editPOUnit, setEditPOUnit] = useState('MT');
  const [editPOExpectedDelivery, setEditPOExpectedDelivery] = useState('');
  const [editPOPaymentTerms, setEditPOPaymentTerms] = useState('');
  const [editPOStatus, setEditPOStatus] = useState<PurchaseOrder['status']>('Draft');

  // GRN Edit/Delete state
  const [editingGRN, setEditingGRN] = useState<GRN | null>(null);
  const [deletingGRN, setDeletingGRN] = useState<GRN | null>(null);
  const [editGRNReceivedQty, setEditGRNReceivedQty] = useState(0);
  const [editGRNAcceptedQty, setEditGRNAcceptedQty] = useState(0);
  const [editGRNRejectedQty, setEditGRNRejectedQty] = useState(0);
  const [editGRNVehicleNo, setEditGRNVehicleNo] = useState('');
  const [editGRNSupplierBatch, setEditGRNSupplierBatch] = useState('');
  const [editGRNQCStatus, setEditGRNQCStatus] = useState<'Pending QC' | 'Approved' | 'Rejected'>('Approved');
  const [editGRNRemarks, setEditGRNRemarks] = useState('');

  const getPOBranch = (po: PurchaseOrder): string => {
    if (po.id.startsWith('po-bhv-') || (po.notes && po.notes.includes('Bhavnagar Purchase'))) {
      return 'Bhavnagar';
    }
    if (po.id.startsWith('po-plj-') || (po.notes && po.notes.includes('Palej Purchase'))) {
      return 'Palej';
    }
    return 'Other';
  };

  const formatMonthLabel = (ym: string): string => {
    const [y, m] = ym.split('-');
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const idx = parseInt(m, 10) - 1;
    if (!isNaN(idx) && monthNames[idx]) {
      return `${monthNames[idx]} ${y}`;
    }
    return ym;
  };

  const uniqueSuppliers = useMemo(() => {
    const set = new Set<string>();
    purchaseOrders.forEach(po => {
      if (po.supplierName) set.add(po.supplierName);
    });
    grns.forEach(g => {
      if (g.supplierName) set.add(g.supplierName);
    });
    return Array.from(set).sort();
  }, [purchaseOrders, grns]);

  const uniqueMaterials = useMemo(() => {
    const set = new Set<string>();
    purchaseOrders.forEach(po => {
      if (po.materialName) set.add(po.materialName);
    });
    grns.forEach(g => {
      if (g.materialName) set.add(g.materialName);
    });
    return Array.from(set).sort();
  }, [purchaseOrders, grns]);

  const uniqueMonths = useMemo(() => {
    const set = new Set<string>();
    purchaseOrders.forEach(po => {
      if (po.orderDate && po.orderDate.length >= 7) {
        set.add(po.orderDate.slice(0, 7));
      }
    });
    grns.forEach(g => {
      if (g.date && g.date.length >= 7) {
        set.add(g.date.slice(0, 7));
      }
    });
    return Array.from(set).sort().reverse();
  }, [purchaseOrders, grns]);

  const activeFilterCount =
    (branchFilter !== 'All' ? 1 : 0) +
    (supplierFilter !== 'All' ? 1 : 0) +
    (materialFilter !== 'All' ? 1 : 0) +
    (monthFilter !== 'All' ? 1 : 0) +
    (statusFilter !== 'All' ? 1 : 0) +
    (sortBy !== 'latest' ? 1 : 0);

  const isFilterActive = activeFilterCount > 0;

  const resetAllFilters = () => {
    setBranchFilter('All');
    setSupplierFilter('All');
    setMaterialFilter('All');
    setMonthFilter('All');
    setStatusFilter('All');
    setSortBy('latest');
    setSearchTerm('');
  };

  const sortLabels: Record<string, string> = {
    oldest: 'Oldest Date First',
    'amount-desc': 'Amount (High to Low)',
    'amount-asc': 'Amount (Low to High)',
    'qty-desc': 'Quantity (High to Low)'
  };

  const filteredPOs = useMemo(() => {
    const term = searchTerm.toLowerCase();
    const filtered = purchaseOrders.filter(po => {
      const matchesBranch = branchFilter === 'All' || getPOBranch(po) === branchFilter;
      const matchesSupplier = supplierFilter === 'All' || po.supplierName === supplierFilter;
      const matchesMaterial = materialFilter === 'All' || po.materialName === materialFilter;
      const matchesMonth = monthFilter === 'All' || (po.orderDate || '').startsWith(monthFilter);
      const matchesStatus = statusFilter === 'All' || po.status === statusFilter;
      const matchesSearch =
        !term ||
        po.poNumber.toLowerCase().includes(term) ||
        po.supplierName.toLowerCase().includes(term) ||
        po.materialName.toLowerCase().includes(term);

      return matchesBranch && matchesSupplier && matchesMaterial && matchesMonth && matchesStatus && matchesSearch;
    });

    if (sortBy === 'latest') {
      return sortByLatest(filtered);
    }
    return [...filtered].sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.orderDate || 0).getTime() - new Date(b.orderDate || 0).getTime();
      }
      if (sortBy === 'amount-desc') return (Number(b.totalAmount) || 0) - (Number(a.totalAmount) || 0);
      if (sortBy === 'amount-asc') return (Number(a.totalAmount) || 0) - (Number(b.totalAmount) || 0);
      if (sortBy === 'qty-desc') return (Number(b.quantity) || 0) - (Number(a.quantity) || 0);
      return 0;
    });
  }, [purchaseOrders, branchFilter, supplierFilter, materialFilter, monthFilter, statusFilter, sortBy, searchTerm]);

  const filteredPOTotalAmount = useMemo(() => {
    return filteredPOs.reduce((acc, po) => acc + (Number(po.totalAmount) || 0), 0);
  }, [filteredPOs]);

  useEffect(() => {
    setPoPage(1);
    setGrnPage(1);
  }, [branchFilter, supplierFilter, materialFilter, monthFilter, statusFilter, sortBy, searchTerm]);

  const totalPOPages = Math.max(1, Math.ceil(filteredPOs.length / poPageSize));
  const safePOPage = Math.min(poPage, totalPOPages);
  const paginatedPOs = useMemo(() => {
    const start = (safePOPage - 1) * poPageSize;
    return filteredPOs.slice(start, start + poPageSize);
  }, [filteredPOs, safePOPage, poPageSize]);

  const filteredGRNs = useMemo(() => {
    const term = searchTerm.toLowerCase();
    const filtered = grns.filter(g => {
      const matchesSupplier = supplierFilter === 'All' || g.supplierName === supplierFilter;
      const matchesMaterial = materialFilter === 'All' || g.materialName === materialFilter;
      const matchesMonth = monthFilter === 'All' || (g.date || '').startsWith(monthFilter);
      const matchesStatus = statusFilter === 'All' || g.qcStatus === statusFilter;
      const matchesSearch =
        !term ||
        g.grnNumber.toLowerCase().includes(term) ||
        g.poNumber.toLowerCase().includes(term) ||
        g.supplierName.toLowerCase().includes(term) ||
        g.materialName.toLowerCase().includes(term);

      return matchesSupplier && matchesMaterial && matchesMonth && matchesStatus && matchesSearch;
    });

    if (sortBy === 'oldest') {
      return [...filtered].sort((a, b) => new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime());
    }
    if (sortBy === 'qty-desc') {
      return [...filtered].sort((a, b) => (Number(b.receivedQuantity) || 0) - (Number(a.receivedQuantity) || 0));
    }
    return sortByLatest(filtered);
  }, [grns, supplierFilter, materialFilter, monthFilter, statusFilter, sortBy, searchTerm]);

  const totalGRNPages = Math.max(1, Math.ceil(filteredGRNs.length / grnPageSize));
  const safeGRNPage = Math.min(grnPage, totalGRNPages);
  const paginatedGRNs = useMemo(() => {
    const start = (safeGRNPage - 1) * grnPageSize;
    return filteredGRNs.slice(start, start + grnPageSize);
  }, [filteredGRNs, safeGRNPage, grnPageSize]);

  const handleCreateGRN = (po: any) => {
    setIsManualGRN(false);
    setSelectedPO(po);
    setReceivedQty(po.quantity);
    setOrderedQty(po.quantity);
    setIsOrderCompleted(true);
    setVehicleNo('');
    setSupplierBatch('');
    setShowGRNModal(true);
  };

  const handleOpenAddGRN = () => {
    setIsManualGRN(true);
    setSelectedPO(null);
    setManualSupplierId('');
    setManualMaterialId('');
    setReceivedQty('');
    setOrderedQty('');
    setIsOrderCompleted(true);
    setVehicleNo('');
    setSupplierBatch('');
    setShowGRNModal(true);
  };

  const submitGRN = (e: React.FormEvent) => {
    e.preventDefault();

    if (isManualGRN) {
      const sup = suppliers.find(s => s.id === manualSupplierId) || suppliers[0];
      const mat = rawMaterials.find(rm => rm.id === manualMaterialId) || rawMaterials[0];

      addGRN({
        poNumber: '-',
        poId: '',
        supplierId: sup?.id || 'manual-sup',
        supplierName: sup?.supplierName || 'Direct Supplier',
        materialId: mat?.id || 'manual-mat',
        materialName: mat?.materialName || 'Raw Material',
        orderedQuantity: Number(orderedQty) || Number(receivedQty),
        receivedQuantity: Number(receivedQty),
        acceptedQuantity: Number(receivedQty),
        rejectedQuantity: Math.max(0, (Number(orderedQty) || Number(receivedQty)) - Number(receivedQty)),
        unit: mat?.unit || 'MT',
        supplierBatchNumber: supplierBatch ? supplierBatch.trim() : '-',
        internalLotNumber: `LOT-${(mat?.materialName || 'RAW').substring(0, 3).toUpperCase()}-2609-${Math.floor(10 + Math.random() * 90)}`,
        manufacturingDate: new Date().toISOString().split('T')[0],
        vehicleNumber: vehicleNo ? vehicleNo.trim() : '-',
        weightReceiptMT: Number(receivedQty),
        date: new Date().toISOString().split('T')[0],
        remarks: 'Manual Goods Receipt Note entered directly without PO.'
      });
    } else if (selectedPO) {
      addGRN({
        poNumber: selectedPO.poNumber,
        poId: selectedPO.id,
        supplierId: selectedPO.supplierId,
        supplierName: selectedPO.supplierName,
        materialId: selectedPO.materialId,
        materialName: selectedPO.materialName,
        orderedQuantity: Number(orderedQty) || selectedPO.quantity,
        receivedQuantity: Number(receivedQty),
        acceptedQuantity: Number(receivedQty),
        rejectedQuantity: Math.max(0, (Number(orderedQty) || Number(receivedQty)) - Number(receivedQty)),
        unit: selectedPO.unit || 'MT',
        supplierBatchNumber: supplierBatch ? supplierBatch.trim() : '-',
        internalLotNumber: `LOT-${(selectedPO.materialName || 'RAW').substring(0, 3).toUpperCase()}-2609-${Math.floor(10 + Math.random() * 90)}`,
        manufacturingDate: new Date().toISOString().split('T')[0],
        vehicleNumber: vehicleNo ? vehicleNo.trim() : '-',
        weightReceiptMT: Number(receivedQty),
        date: new Date().toISOString().split('T')[0],
        remarks: 'Goods received at factory weighbridge and accepted into raw stores.'
      });

      if (selectedPO.id && selectedPO.id !== 'direct') {
        const targetStatus: PurchaseOrder['status'] = isOrderCompleted ? 'GRN Completed' : 'Partial GRN';
        updatePurchaseOrder(selectedPO.id, { status: targetStatus });
      }
    }

    setSelectedPO(null);
    setIsManualGRN(false);
    setReceivedQty(0);
    setOrderedQty(0);
    setIsOrderCompleted(true);
    setVehicleNo('');
    setSupplierBatch('');
    setShowGRNModal(false);
    setActiveTab('grn');
  };

  // PO Edit handlers
  const openEditPOModal = (po: PurchaseOrder) => {
    setEditingPO(po);
    setEditPOSupplierName(po.supplierName);
    setEditPOMaterialName(po.materialName);
    setEditPOQuantity(po.quantity);
    setEditPORate(po.rate);
    setEditPOUnit(po.unit || 'MT');
    setEditPOExpectedDelivery(po.expectedDelivery);
    setEditPOPaymentTerms(po.paymentTerms || '');
    setEditPOStatus(po.status);
  };

  const handleSavePOEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPO) return;
    const poToEdit = editingPO;
    setEditingPO(null);
    const totalAmount = editPOQuantity * editPORate;
    await updatePurchaseOrder(poToEdit.id, {
      supplierName: editPOSupplierName,
      materialName: editPOMaterialName,
      quantity: Number(editPOQuantity),
      rate: Number(editPORate),
      totalAmount: Number(totalAmount),
      unit: editPOUnit,
      expectedDelivery: editPOExpectedDelivery,
      paymentTerms: editPOPaymentTerms,
      status: editPOStatus
    });
  };

  const handleDeletePOConfirm = async () => {
    if (!deletingPO) return;
    const id = deletingPO.id;
    setDeletingPO(null);
    await deletePurchaseOrder(id);
  };

  // GRN Edit handlers
  const openEditGRNModal = (g: GRN) => {
    setEditingGRN(g);
    setEditGRNReceivedQty(g.receivedQuantity);
    setEditGRNAcceptedQty(g.acceptedQuantity);
    setEditGRNRejectedQty(g.rejectedQuantity);
    setEditGRNVehicleNo(g.vehicleNumber);
    setEditGRNSupplierBatch(g.supplierBatchNumber);
    setEditGRNQCStatus(g.qcStatus);
    setEditGRNRemarks(g.remarks || '');
  };

  const handleSaveGRNEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGRN) return;
    const grnToEdit = editingGRN;
    setEditingGRN(null);
    await updateGRN(grnToEdit.id, {
      receivedQuantity: Number(editGRNReceivedQty),
      acceptedQuantity: Number(editGRNAcceptedQty),
      rejectedQuantity: Number(editGRNRejectedQty),
      weightReceiptMT: Number(editGRNReceivedQty),
      vehicleNumber: editGRNVehicleNo,
      supplierBatchNumber: editGRNSupplierBatch,
      qcStatus: editGRNQCStatus,
      remarks: editGRNRemarks
    });
  };

  const handleDeleteGRNConfirm = async () => {
    if (!deletingGRN) return;
    const id = deletingGRN.id;
    setDeletingGRN(null);
    await deleteGRN(id);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isFilterOpen) setIsFilterOpen(false);
        if (showGRNModal) {
          setShowGRNModal(false);
          setSelectedPO(null);
          setIsManualGRN(false);
        }
        if (editingPO) setEditingPO(null);
        if (editingGRN) setEditingGRN(null);
        if (deletingPO) setDeletingPO(null);
        if (deletingGRN) setDeletingGRN(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showGRNModal, editingPO, editingGRN, deletingPO, deletingGRN, isFilterOpen]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <ModuleHeader
        tabs={
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-200 pb-2">
            <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg overflow-x-auto">
              <button
                onClick={() => setActiveTab('orders')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${activeTab === 'orders' ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                  }`}
              >
                Purchase Orders ({purchaseOrders.length})
              </button>
              <button
                onClick={() => setActiveTab('grn')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${activeTab === 'grn' ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                  }`}
              >
                Goods Receipt Notes (GRN) ({grns.length})
              </button>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  placeholder="Search PO, supplier, material..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="text-xs pl-8 pr-3 py-1.5 bg-white border border-neutral-200 rounded-md w-full outline-none text-neutral-800"
                />
              </div>

              {/* Filter Button & Dropdown Popover */}
              <div className="relative" ref={filterRef}>
                <button
                  type="button"
                  id="purchase-filter-btn"
                  onClick={() => setIsFilterOpen(!isFilterOpen)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 border transition-all cursor-pointer whitespace-nowrap ${
                    isFilterActive
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900 shadow-2xs font-semibold'
                      : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50 hover:border-neutral-300 shadow-2xs'
                  }`}
                  title="Filter purchase orders & GRNs"
                >
                  <Filter className={`w-3.5 h-3.5 ${isFilterActive ? 'text-emerald-700' : 'text-neutral-500'}`} />
                  <span>Filter</span>
                  <ChevronDown className={`w-3 h-3 text-neutral-400 transition-transform duration-200 ${isFilterOpen ? 'rotate-180 text-neutral-700' : ''}`} />
                  {activeFilterCount > 0 && (
                    <span className="w-4 h-4 rounded-full bg-emerald-700 text-white text-[10px] font-bold flex items-center justify-center">
                      {activeFilterCount}
                    </span>
                  )}
                </button>

                {isFilterOpen && (
                  <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white rounded-xl shadow-xl border border-neutral-200 p-4 z-40 space-y-3 text-xs">
                    <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
                      <div className="flex items-center gap-1.5 font-semibold text-neutral-900">
                        <Filter className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Purchase Filters</span>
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

                    {activeTab === 'orders' && (
                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-neutral-700">
                          Plant / Branch
                        </label>
                        <CustomSelect
                          value={branchFilter}
                          onChange={setBranchFilter}
                          options={[
                            { value: 'All', label: 'All Plants (Bhavnagar + Palej)' },
                            { value: 'Bhavnagar', label: 'Bhavnagar Purchase' },
                            { value: 'Palej', label: 'Palej Purchase' }
                          ]}
                        />
                      </div>
                    )}

                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-neutral-700">
                        Supplier
                      </label>
                      <CustomSelect
                        value={supplierFilter}
                        onChange={setSupplierFilter}
                        searchable
                        options={[
                          { value: 'All', label: 'All Suppliers' },
                          ...uniqueSuppliers.map(s => ({ value: s, label: s }))
                        ]}
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-neutral-700">
                        Material
                      </label>
                      <CustomSelect
                        value={materialFilter}
                        onChange={setMaterialFilter}
                        searchable
                        options={[
                          { value: 'All', label: 'All Materials' },
                          ...uniqueMaterials.map(m => ({ value: m, label: m }))
                        ]}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-neutral-700">
                          Month
                        </label>
                        <CustomSelect
                          value={monthFilter}
                          onChange={setMonthFilter}
                          options={[
                            { value: 'All', label: 'All Months' },
                            ...uniqueMonths.map(ym => ({ value: ym, label: formatMonthLabel(ym) }))
                          ]}
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-neutral-700">
                          Status
                        </label>
                        <CustomSelect
                          value={statusFilter}
                          onChange={setStatusFilter}
                          options={
                            activeTab === 'orders'
                              ? [
                                  { value: 'All', label: 'All Statuses' },
                                  { value: 'Billed', label: 'Billed' },
                                  { value: 'Issued', label: 'Issued' },
                                  { value: 'GRN Completed', label: 'GRN Completed' },
                                  { value: 'Partial GRN', label: 'Partial GRN' },
                                  { value: 'Draft', label: 'Draft' },
                                  { value: 'Cancelled', label: 'Cancelled' }
                                ]
                              : [
                                  { value: 'All', label: 'All Statuses' },
                                  { value: 'Approved', label: 'Verified' },
                                  { value: 'Pending QC', label: 'Pending QC' },
                                  { value: 'Rejected', label: 'Rejected' }
                                ]
                          }
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-neutral-700">
                        Sort Order
                      </label>
                      <CustomSelect
                        value={sortBy}
                        onChange={setSortBy}
                        options={
                          activeTab === 'orders'
                            ? [
                                { value: 'latest', label: 'Latest Date First' },
                                { value: 'oldest', label: 'Oldest Date First' },
                                { value: 'amount-desc', label: 'Total Amount (High to Low)' },
                                { value: 'amount-asc', label: 'Total Amount (Low to High)' },
                                { value: 'qty-desc', label: 'Quantity (High to Low)' }
                              ]
                            : [
                                { value: 'latest', label: 'Latest Date First' },
                                { value: 'oldest', label: 'Oldest Date First' },
                                { value: 'qty-desc', label: 'Quantity (High to Low)' }
                              ]
                        }
                      />
                    </div>

                    <div className="pt-2 border-t border-neutral-100 flex items-center justify-between">
                      <span className="text-[10px] text-neutral-500">
                        Showing {activeTab === 'orders' ? filteredPOs.length : filteredGRNs.length} of {activeTab === 'orders' ? purchaseOrders.length : grns.length}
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
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-neutral-900">
              Purchase Management &amp; Goods Receipt (GRN)
            </h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono">
              Raw Mineral &amp; Packaging Procurement
            </span>
          </div>
          <p className="text-xs text-neutral-500 mt-0.5">
            Create Purchase Orders, record weighbridge delivery via GRN, and automatically credit Raw Material Inventory upon verification.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'grn' ? (
            <>
              <button
                id="btn-add-grn"
                onClick={handleOpenAddGRN}
                className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add GRN</span>
              </button>
              <button
                onClick={() => {
                  setQuickAddType('Purchase Order');
                  setIsQuickAddOpen(true);
                }}
                className="px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Purchase Order</span>
              </button>
            </>
          ) : (
            <button
              onClick={() => {
                setQuickAddType('Purchase Order');
                setIsQuickAddOpen(true);
              }}
              className="px-3.5 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Purchase Order</span>
            </button>
          )}
        </div>
      </ModuleHeader>

      {/* Active Filter Chips & Summary Bar */}
      {(isFilterActive || searchTerm) && (
        <div className="flex flex-wrap items-center gap-2 text-xs bg-white border border-neutral-200 rounded-lg px-3 py-2 shadow-2xs">
          <span className="text-neutral-500 font-medium mr-1">Active Filters:</span>
          {activeTab === 'orders' && branchFilter !== 'All' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-900 rounded border border-emerald-200 text-[11px] font-medium">
              <span>Plant: <strong>{branchFilter} Purchase</strong></span>
              <button type="button" onClick={() => setBranchFilter('All')} className="hover:text-rose-600 cursor-pointer">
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
          {materialFilter !== 'All' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-900 rounded border border-blue-200 text-[11px] font-medium">
              <span>Material: <strong>{materialFilter}</strong></span>
              <button type="button" onClick={() => setMaterialFilter('All')} className="hover:text-rose-600 cursor-pointer">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {monthFilter !== 'All' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-neutral-100 text-neutral-800 rounded border border-neutral-200 text-[11px] font-medium">
              <span>Month: <strong>{formatMonthLabel(monthFilter)}</strong></span>
              <button type="button" onClick={() => setMonthFilter('All')} className="hover:text-rose-600 cursor-pointer">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {statusFilter !== 'All' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-neutral-100 text-neutral-800 rounded border border-neutral-200 text-[11px] font-medium">
              <span>Status: <strong>{statusFilter}</strong></span>
              <button type="button" onClick={() => setStatusFilter('All')} className="hover:text-rose-600 cursor-pointer">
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
          {searchTerm && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-neutral-100 text-neutral-800 rounded border border-neutral-200 text-[11px] font-medium">
              <span>Search: <strong>"{searchTerm}"</strong></span>
              <button type="button" onClick={() => setSearchTerm('')} className="hover:text-rose-600 cursor-pointer">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          <div className="ml-auto flex items-center gap-3">
            {activeTab === 'orders' && (
              <span className="text-[11px] font-mono text-neutral-600">
                Filtered ({filteredPOs.length}): <strong className="text-neutral-900">₹{(Math.round(filteredPOTotalAmount * 100) / 100).toLocaleString('en-IN')}</strong>
              </span>
            )}
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-[11px] text-rose-600 hover:underline font-medium cursor-pointer"
            >
              Clear All
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: PURCHASE ORDERS */}
      {activeTab === 'orders' && (
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-center min-w-[800px]">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 font-semibold text-neutral-600 whitespace-nowrap">
                  <th className="p-3 text-center">PO Number &amp; Date</th>
                  <th className="p-3 text-center">Supplier Name</th>
                  <th className="p-3 text-center">Material Required</th>
                  <th className="p-3 text-center">Quantity</th>
                  <th className="p-3 text-center">Rate &amp; Total (₹)</th>
                  <th className="p-3 text-center">Status</th>
                  <th className="p-3 text-center">Action</th>
                  <th className="p-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 whitespace-nowrap">
                {paginatedPOs.map(po => (
                  <tr key={po.id} className="hover:bg-neutral-50/70 transition-colors">
                    <td className="p-3 text-center">
                      <div className="font-mono font-bold text-neutral-900">{po.poNumber}</div>
                      <div className="text-[11px] text-neutral-400">{po.orderDate} · ETA {po.expectedDelivery}</div>
                    </td>
                    <td className="p-3 text-center">
                      <div className="font-semibold text-neutral-900">{po.supplierName}</div>
                      <div className="text-[11px] text-neutral-500 font-mono">Terms: {po.paymentTerms}</div>
                    </td>
                    <td className="p-3 text-center font-medium text-neutral-900">{po.materialName}</td>
                    <td className="p-3 text-center font-mono tabular-nums font-semibold">
                      {po.quantity} {po.unit}
                    </td>
                    <td className="p-3 text-center">
                      <div className="font-mono tabular-nums font-bold text-neutral-900">
                        ₹{po.totalAmount.toLocaleString('en-IN')}
                      </div>
                      <div className="text-[10px] text-neutral-400 font-mono">
                        ₹{po.rate}/{po.unit}
                      </div>
                    </td>
                    <td className="p-3 text-center">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded uppercase tracking-wider ${po.status === 'GRN Completed' || po.status === 'Billed' ? 'bg-emerald-100 text-emerald-800' :
                        po.status === 'Partial GRN' ? 'bg-amber-100 text-amber-800' :
                          po.status === 'Issued' ? 'bg-blue-100 text-blue-800' :
                            'bg-neutral-100 text-neutral-700'
                        }`}>
                        {po.status === 'Partial GRN' ? 'Pending (Partial)' : po.status}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      {po.status !== 'GRN Completed' && po.status !== 'Billed' ? (
                        <button
                          onClick={() => handleCreateGRN(po)}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold inline-flex items-center gap-1 mx-auto cursor-pointer"
                        >
                          <FileCheck className="w-3 h-3" />
                          <span>Create GRN</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-emerald-700 font-medium font-mono">
                          Received ✓
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => openEditPOModal(po)}
                          className="p-1 bg-white border border-neutral-300 hover:bg-neutral-100 rounded text-neutral-700 cursor-pointer shadow-2xs"
                          title="Edit Purchase Order"
                        >
                          <Edit className="w-3.5 h-3.5 text-neutral-600" />
                        </button>
                        <button
                          onClick={() => setDeletingPO(po)}
                          className="p-1 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded text-rose-700 cursor-pointer shadow-2xs"
                          title="Delete Purchase Order"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredPOs.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-neutral-500">
                      {isFilterActive || searchTerm ? (
                        <>
                          <p className="mb-2 text-xs">No Purchase Orders match the current filters.</p>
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
                          <p className="mb-2 text-xs">No Purchase Orders found.</p>
                          <button
                            type="button"
                            onClick={() => {
                              setQuickAddType('Purchase Order');
                              setIsQuickAddOpen(true);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-xs font-semibold cursor-pointer shadow-xs"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add First Purchase Order</span>
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={safePOPage}
            totalItems={filteredPOs.length}
            pageSize={poPageSize}
            onPageChange={setPoPage}
            onPageSizeChange={(size) => {
              setPoPageSize(size);
              setPoPage(1);
            }}
            itemLabel="purchase orders"
          />
        </div>
      )}

      {/* TAB 2: GRN LIST */}
      {activeTab === 'grn' && (
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-center min-w-[800px]">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 font-semibold text-neutral-600 whitespace-nowrap">
                  <th className="p-3 text-center">GRN &amp; Date</th>
                  <th className="p-3 text-center">PO Reference</th>
                  <th className="p-3 text-center">Supplier &amp; Vehicle</th>
                  <th className="p-3 text-center">Material &amp; Batch</th>
                  <th className="p-3 text-center">Received vs Accepted</th>
                  <th className="p-3 text-center">Receipt Status</th>
                  <th className="p-3 text-center">Inventory Entry</th>
                  <th className="p-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 whitespace-nowrap">
                {paginatedGRNs.map(g => (
                  <tr key={g.id} className="hover:bg-neutral-50/70 transition-colors">
                    <td className="p-3 text-center">
                      <div className="font-mono font-bold text-neutral-900">{g.grnNumber}</div>
                      <div className="text-[11px] text-neutral-400">{g.date}</div>
                    </td>
                    <td className="p-3 text-center font-mono text-neutral-700">
                      {!g.poNumber || g.poNumber === '-' || g.poNumber === 'NA' || g.poNumber === 'PO-DIRECT' ? (
                        <span className="text-neutral-400 font-semibold">-</span>
                      ) : (
                        g.poNumber
                      )}
                    </td>
                    <td className="p-3 text-center">
                      <div className="font-semibold text-neutral-900">{g.supplierName}</div>
                      <div className="text-[11px] text-neutral-500 font-mono">Truck: {g.vehicleNumber}</div>
                    </td>
                    <td className="p-3 text-center">
                      <div className="font-medium text-neutral-900">{g.materialName}</div>
                      <div className="text-[10px] text-neutral-500 font-mono">Lot: {g.internalLotNumber}</div>
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums">
                      <div>Rec: {g.receivedQuantity} {g.unit}</div>
                      <div className="font-bold text-emerald-700">Acc: {g.acceptedQuantity} {g.unit}</div>
                      {g.rejectedQuantity > 0 && (
                        <div className="text-rose-600 text-[10px]">Rej: {g.rejectedQuantity} {g.unit}</div>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 uppercase">
                        Verified
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      {g.enteredInventory ? (
                        <span className="text-[11px] text-emerald-700 font-semibold inline-flex items-center justify-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Stock Credited</span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-amber-700 font-medium">Pending QC</span>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => openEditGRNModal(g)}
                          className="p-1 bg-white border border-neutral-300 hover:bg-neutral-100 rounded text-neutral-700 cursor-pointer shadow-2xs"
                          title="Edit GRN"
                        >
                          <Edit className="w-3.5 h-3.5 text-neutral-600" />
                        </button>
                        <button
                          onClick={() => setDeletingGRN(g)}
                          className="p-1 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded text-rose-700 cursor-pointer shadow-2xs"
                          title="Delete GRN"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredGRNs.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-neutral-500">
                      {isFilterActive || searchTerm ? (
                        <>
                          <p className="mb-2 text-xs">No Goods Receipt Notes match the current filters.</p>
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
                          <p className="mb-2 text-xs">No Goods Receipt Notes found.</p>
                          <button
                            type="button"
                            onClick={handleOpenAddGRN}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-xs font-semibold cursor-pointer shadow-xs"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add First GRN</span>
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={safeGRNPage}
            totalItems={filteredGRNs.length}
            pageSize={grnPageSize}
            onPageChange={setGrnPage}
            onPageSizeChange={(size) => {
              setGrnPageSize(size);
              setGrnPage(1);
            }}
            itemLabel="GRNs"
          />
        </div>
      )}

      {/* CREATE / ADD GRN MODAL */}
      {showGRNModal && (isManualGRN || selectedPO) && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) { setShowGRNModal(false); setSelectedPO(null); setIsManualGRN(false); } }}
          className="fixed inset-0 z-50 overflow-y-auto bg-neutral-900/60 backdrop-blur-xs p-4 sm:p-6 flex items-start justify-center animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-neutral-200 w-full max-w-lg p-5 text-xs my-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                  <FileCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-neutral-900">
                    {isManualGRN ? 'Add Goods Receipt Note (GRN)' : `Create Goods Receipt Note (GRN) for ${selectedPO?.poNumber}`}
                  </h3>
                  <p className="text-[11px] text-neutral-500">
                    {isManualGRN ? 'Manual GRN Entry · Direct Delivery Receipt' : 'Weighbridge verification & incoming goods receipt'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { setShowGRNModal(false); setSelectedPO(null); setIsManualGRN(false); }}
                className="text-neutral-400 hover:text-neutral-600 cursor-pointer p-1 rounded-md hover:bg-neutral-100 transition-colors"
                title="Close (Esc)"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={submitGRN} className="space-y-3.5">
              {isManualGRN ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-neutral-700 font-semibold mb-1">
                      Supplier
                    </label>
                    <CustomSelect
                      value={manualSupplierId}
                      onChange={setManualSupplierId}
                      placeholder="Select Supplier"
                      options={suppliers.map(s => ({ value: s.id, label: s.supplierName }))}
                    />
                  </div>
                  <div>
                    <label className="block text-neutral-700 font-semibold mb-1">
                      Raw Material
                    </label>
                    <CustomSelect
                      value={manualMaterialId}
                      onChange={setManualMaterialId}
                      placeholder="Select Raw Material"
                      options={rawMaterials.map(rm => ({ value: rm.id, label: `${rm.materialName} (${rm.unit})` }))}
                    />
                  </div>
                </div>
              ) : (
                selectedPO && (
                  <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-2.5 text-[11px] grid grid-cols-3 gap-2">
                    <div>
                      <span className="text-neutral-500 block text-[10px] uppercase font-semibold">PO Reference</span>
                      <span className="font-mono font-bold text-neutral-900">{selectedPO.poNumber}</span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[10px] uppercase font-semibold">Supplier</span>
                      <span className="font-semibold text-neutral-900 truncate block" title={selectedPO.supplierName}>
                        {selectedPO.supplierName}
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[10px] uppercase font-semibold">Material</span>
                      <span className="font-semibold text-neutral-900 truncate block" title={selectedPO.materialName}>
                        {selectedPO.materialName}
                      </span>
                    </div>
                  </div>
                )
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Weighbridge Received Qty ({isManualGRN ? (rawMaterials.find(rm => rm.id === manualMaterialId)?.unit || 'MT') : (selectedPO?.unit || 'MT')}) <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    required
                    value={receivedQty}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setReceivedQty(raw === '' ? '' : Number(raw));

                      if (e.target.value !== '') {
                        const rec = Number(e.target.value);
                        const ord = Number(orderedQty) || 0;
                        if (ord > 0) setIsOrderCompleted(rec >= ord);
                      }
                    }}
                    className="w-full border border-neutral-300 rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Ordered Quantity ({isManualGRN ? (rawMaterials.find(rm => rm.id === manualMaterialId)?.unit || 'MT') : (selectedPO?.unit || 'MT')}) <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"

                    required
                    value={orderedQty}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setOrderedQty(raw === '' ? '' : Number(raw));
                      if (raw !== '') {
                        const ord = Number(raw);
                        const rec = Number(receivedQty) || 0;
                        if (ord > 0) setIsOrderCompleted(rec >= ord);
                      }
                    }}
                    className="w-full border border-neutral-300 rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Vehicle Truck No. <span className="text-neutral-400 text-xs font-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={vehicleNo}
                    onChange={(e) => setVehicleNo(e.target.value)}
                    placeholder="Enter vehicle number (Optional)"
                    className="w-full border border-neutral-300 rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Supplier Mine Batch No. <span className="text-neutral-400 text-xs font-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={supplierBatch}
                    onChange={(e) => setSupplierBatch(e.target.value)}
                    placeholder="Enter supplier batch number (Optional)"
                    className="w-full border border-neutral-300 rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Live Calculation: Difference / Shortage / Excess */}
              {(() => {
                const numRec = Number(receivedQty) || 0;
                const numOrd = Number(orderedQty) || 0;
                const currentUnit = isManualGRN ? (rawMaterials.find(rm => rm.id === manualMaterialId)?.unit || 'MT') : (selectedPO?.unit || 'MT');
                const diff = numOrd - numRec;

                return (
                  <div className="space-y-2">
                    {numOrd > 0 && numRec > 0 && (
                      <div className={`p-2.5 rounded-lg text-xs flex items-center justify-between border ${diff > 0
                        ? 'bg-amber-50 border-amber-200 text-amber-900'
                        : diff < 0
                          ? 'bg-blue-50 border-blue-200 text-blue-900'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        }`}>
                        <div className="flex items-center gap-1.5 font-medium">
                          {diff > 0 ? (
                            <>
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              <span>Pending / Shortage Quantity:</span>
                            </>
                          ) : diff < 0 ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                              <span>Excess Quantity Received:</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>Quantity Status:</span>
                            </>
                          )}
                        </div>
                        <strong className="font-mono">
                          {diff > 0
                            ? `${diff.toFixed(1).replace(/\.0$/, '')} ${currentUnit} pending`
                            : diff < 0
                              ? `+${Math.abs(diff).toFixed(1).replace(/\.0$/, '')} ${currentUnit} excess`
                              : `Fully matched (${numRec} ${currentUnit})`}
                        </strong>

                      </div>
                    )}

                    {!isManualGRN && selectedPO && (
                      <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-lg space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="flex items-center gap-2 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={isOrderCompleted}
                              onChange={(e) => setIsOrderCompleted(e.target.checked)}
                              className="w-4 h-4 rounded text-emerald-600 border-neutral-300 focus:ring-emerald-500 cursor-pointer"
                            />
                            <span className="text-xs font-semibold text-neutral-800">
                              {isOrderCompleted ? 'Mark Order as Completed' : 'Keep Order as Pending (Partial Delivery)'}
                            </span>
                          </label>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${isOrderCompleted ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                            }`}>
                            {isOrderCompleted ? 'Completed' : 'Pending'}
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-500">
                          {isOrderCompleted
                            ? 'Purchase Order will be marked Completed upon submission.'
                            : 'Purchase Order will remain Pending (Partial GRN) for remaining shipments.'}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })()}
              {false && (
                <div>





                </div>
              )}

              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-[11px] text-emerald-800">
                <strong>Automation Trigger:</strong> Accepted quantity will automatically be credited to Raw Material Stock and available for production planning upon submission.
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => { setShowGRNModal(false); setSelectedPO(null); setIsManualGRN(false); }}
                  className="px-3.5 py-1.5 border border-neutral-300 rounded-lg text-neutral-700 hover:bg-neutral-50 cursor-pointer font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg cursor-pointer shadow-xs"
                >
                  Confirm GRN &amp; Update Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT PO MODAL */}
      {editingPO && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setEditingPO(null); }}
          className="fixed inset-0 z-50 overflow-y-auto bg-neutral-900/60 backdrop-blur-xs p-4 sm:p-6 flex items-start justify-center animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-neutral-200 w-full max-w-lg p-5 text-xs my-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 mb-4">
              <h3 className="text-sm font-bold text-neutral-900">
                Edit Purchase Order ({editingPO.poNumber})
              </h3>
              <button onClick={() => setEditingPO(null)} className="text-neutral-400 hover:text-neutral-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePOEdit} className="space-y-3">
              <div>
                <label className="block text-neutral-700 font-medium mb-1">
                  Supplier Name <span className="text-red-500 font-bold">*</span>
                </label>
                <input
                  type="text"
                  value={editPOSupplierName}
                  onChange={(e) => setEditPOSupplierName(e.target.value)}
                  required
                  className="w-full border border-neutral-300 rounded p-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-neutral-700 font-medium mb-1">
                  Material Name <span className="text-red-500 font-bold">*</span>
                </label>
                <input
                  type="text"
                  value={editPOMaterialName}
                  onChange={(e) => setEditPOMaterialName(e.target.value)}
                  required
                  className="w-full border border-neutral-300 rounded p-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Quantity <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={editPOQuantity}
                    onChange={(e) => setEditPOQuantity(Number(e.target.value))}
                    required
                    className="w-full border border-neutral-300 rounded p-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Rate (₹) <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="number"
                    value={editPORate}
                    onChange={(e) => setEditPORate(Number(e.target.value))}
                    required
                    className="w-full border border-neutral-300 rounded p-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Unit <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    value={editPOUnit}
                    onChange={(e) => setEditPOUnit(e.target.value)}
                    required
                    className="w-full border border-neutral-300 rounded p-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Expected Delivery <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="date"
                    value={editPOExpectedDelivery}
                    onChange={(e) => setEditPOExpectedDelivery(e.target.value)}
                    required
                    className="w-full border border-neutral-300 rounded p-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Status</label>
                  <CustomSelect
                    value={editPOStatus}
                    onChange={(val) => setEditPOStatus(val as PurchaseOrder['status'])}
                    options={[
                      { value: 'Draft', label: 'Draft' },
                      { value: 'Issued', label: 'Issued' },
                      { value: 'Partial GRN', label: 'Partial GRN (Pending)' },
                      { value: 'GRN Completed', label: 'GRN Completed' },
                      { value: 'Billed', label: 'Billed' },
                      { value: 'Cancelled', label: 'Cancelled' }
                    ]}
                  />
                </div>
              </div>

              <div>
                <label className="block text-neutral-700 font-medium mb-1">Payment Terms</label>
                <input
                  type="text"
                  value={editPOPaymentTerms}
                  onChange={(e) => setEditPOPaymentTerms(e.target.value)}
                  className="w-full border border-neutral-300 rounded p-2 text-xs"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setEditingPO(null)}
                  className="px-3.5 py-1.5 border border-neutral-300 rounded text-neutral-700 hover:bg-neutral-50 cursor-pointer font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white font-semibold rounded cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT GRN MODAL */}
      {editingGRN && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setEditingGRN(null); }}
          className="fixed inset-0 z-50 overflow-y-auto bg-neutral-900/60 backdrop-blur-xs p-4 sm:p-6 flex items-start justify-center animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-neutral-200 w-full max-w-lg p-5 text-xs my-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 mb-4">
              <h3 className="text-sm font-bold text-neutral-900">
                Edit GRN ({editingGRN.grnNumber})
              </h3>
              <button onClick={() => setEditingGRN(null)} className="text-neutral-400 hover:text-neutral-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveGRNEdit} className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Received Qty <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={editGRNReceivedQty}
                    onChange={(e) => setEditGRNReceivedQty(Number(e.target.value))}
                    required
                    className="w-full border border-neutral-300 rounded p-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Accepted Qty <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={editGRNAcceptedQty}
                    onChange={(e) => setEditGRNAcceptedQty(Number(e.target.value))}
                    required
                    className="w-full border border-neutral-300 rounded p-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Rejected Qty <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={editGRNRejectedQty}
                    onChange={(e) => setEditGRNRejectedQty(Number(e.target.value))}
                    required
                    className="w-full border border-neutral-300 rounded p-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Vehicle Truck No. <span className="text-neutral-400 text-xs font-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={editGRNVehicleNo}
                    onChange={(e) => setEditGRNVehicleNo(e.target.value)}
                    className="w-full border border-neutral-300 rounded p-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Supplier Batch <span className="text-neutral-400 text-xs font-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={editGRNSupplierBatch}
                    onChange={(e) => setEditGRNSupplierBatch(e.target.value)}
                    className="w-full border border-neutral-300 rounded p-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-neutral-700 font-medium mb-1">Receipt Status</label>
                <CustomSelect
                  value={editGRNQCStatus}
                  onChange={(val) => setEditGRNQCStatus(val as any)}
                  options={[
                    { value: 'Approved', label: 'Verified' },
                    { value: 'Pending QC', label: 'Pending Verification' },
                    { value: 'Rejected', label: 'Rejected' }
                  ]}
                />
              </div>

              <div>
                <label className="block text-neutral-700 font-medium mb-1">Remarks</label>
                <input
                  type="text"
                  value={editGRNRemarks}
                  onChange={(e) => setEditGRNRemarks(e.target.value)}
                  className="w-full border border-neutral-300 rounded p-2 text-xs"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setEditingGRN(null)}
                  className="px-3.5 py-1.5 border border-neutral-300 rounded text-neutral-700 hover:bg-neutral-50 cursor-pointer font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white font-semibold rounded cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE PO MODAL */}
      <ConfirmModal
        isOpen={!!deletingPO}
        title="Delete Purchase Order"
        message={`Are you sure you want to delete purchase order ${deletingPO?.poNumber} for ${deletingPO?.supplierName}?`}
        confirmText="Delete PO"
        onConfirm={handleDeletePOConfirm}
        onClose={() => setDeletingPO(null)}
      />

      {/* CONFIRM DELETE GRN MODAL */}
      <ConfirmModal
        isOpen={!!deletingGRN}
        title="Delete Goods Receipt Note"
        message={`Are you sure you want to delete GRN ${deletingGRN?.grnNumber}?`}
        confirmText="Delete GRN"
        onConfirm={handleDeleteGRNConfirm}
        onClose={() => setDeletingGRN(null)}
      />
    </div>
  );
};
