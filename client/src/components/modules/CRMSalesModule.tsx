import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Plus,
  UserPlus,
  ArrowRight,
  Check,
  FileText,
  Search,
  Filter,
  ChevronDown,
  ChevronRight,
  TrendingUp,
  Download,
  Edit,
  Trash2,
  X,
  RefreshCw,
  AlertCircle,
  Truck,
  Factory,
  Cog,
  Loader2
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { LeadStage, Lead } from '../../types/erp';
import { ConfirmModal } from '../modals/ConfirmModal';
import { LostReasonModal } from '../modals/LostReasonModal';
import { LeadFormModal } from '../crm/LeadFormModal';
import { ModuleHeader } from '../common/ModuleHeader';
import { CustomSelect } from '../common/CustomSelect';
import { sortByLatest } from '../../utils/sortUtils';

export const CRMSalesModule: React.FC = () => {
  const {
    leads,
    convertLeadToCustomer,
    setIsQuickAddOpen,
    setQuickAddType,
    salesOrders,
    historicalSales,
    updateSalesOrder,
    invoices,
    customers,
    setActiveModule,
    products,
    addLead,
    updateLead,
    deleteLead,
    refreshAllData,
    isSyncing,
    showToast,
    createDispatchChallan,
    createProductionOrderFromSO,
    vehicles,
    productionBatches
  } = useERP();

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tabFromUrl = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<'pipeline' | 'leads' | 'analytics'>(() => {
    if (tabFromUrl === 'analytics') return 'analytics';
    if (tabFromUrl === 'leads') return 'leads';
    return 'pipeline';
  });

  useEffect(() => {
    if (tabFromUrl === 'analytics' || tabFromUrl === 'leads' || tabFromUrl === 'pipeline') {
      setActiveTab(tabFromUrl);
    }
  }, [tabFromUrl]);

  // Dispatch modal state
  const [dispatchingOrder, setDispatchingOrder] = useState<(typeof salesOrders)[0] | null>(null);
  const [dispatchQuantityInput, setDispatchQuantityInput] = useState<string>('');
  const [dispatchError, setDispatchError] = useState<string>('');
  const [isSubmittingDispatch, setIsSubmittingDispatch] = useState<boolean>(false);

  const handleOpenDispatchModal = (so: (typeof salesOrders)[0]) => {
    setDispatchingOrder(so);
    const total = Number(so.quantityMT) || 0;
    const dispatched = Number(so.dispatchedQuantityMT) || 0;
    const remaining = so.remainingQuantityMT !== undefined ? Number(so.remainingQuantityMT) : Math.max(0, total - dispatched);
    const targetProd = products.find(p => p.id === so.productId || p.productName?.toLowerCase().trim() === (so.productName || '').toLowerCase().trim());
    const physicalStock = targetProd ? Number(targetProd.currentStockMT) : 0;
    const defaultQty = Math.min(remaining, physicalStock);
    setDispatchQuantityInput(String(defaultQty > 0 ? defaultQty : ''));
    setDispatchError('');
  };

  const handleConfirmDispatch = () => {
    if (!dispatchingOrder) return;
    const qty = Number(dispatchQuantityInput);
    if (!qty || qty <= 0) {
      setDispatchError('Please enter a valid dispatch quantity in MT.');
      return;
    }

    const total = Number(dispatchingOrder.quantityMT) || 0;
    const alreadyDispatched = Number(dispatchingOrder.dispatchedQuantityMT) || 0;
    const remaining = dispatchingOrder.remainingQuantityMT !== undefined ? Number(dispatchingOrder.remainingQuantityMT) : Math.max(0, total - alreadyDispatched);

    const targetProd = products.find(p => p.id === dispatchingOrder.productId || p.productName?.toLowerCase().trim() === (dispatchingOrder.productName || '').toLowerCase().trim());
    const physicalStock = targetProd ? Number(targetProd.currentStockMT) : 0;

    if (qty > remaining) {
      setDispatchError(`Quantity cannot exceed remaining order quantity (${remaining} MT).`);
      return;
    }

    if (qty > physicalStock) {
      setDispatchError(`Quantity exceeds available warehouse stock (${physicalStock.toFixed(1)} MT).`);
      return;
    }

    setIsSubmittingDispatch(true);
    try {
      const selectedVeh = vehicles[0];
      const batch = productionBatches.find(b => b.productName === dispatchingOrder.productName);

      createDispatchChallan({
        salesOrderId: dispatchingOrder.id,
        orderNumber: dispatchingOrder.orderNumber,
        customerId: dispatchingOrder.customerId,
        customerName: dispatchingOrder.customerName,
        productName: dispatchingOrder.productName,
        batchNumber: batch?.batchNumber || `BNT-2609-${Math.floor(100 + Math.random() * 900)}`,
        quantityMT: qty,
        bagsCount: dispatchingOrder.packagingUnits
          ? Math.ceil((qty / (dispatchingOrder.quantityMT || 1)) * dispatchingOrder.packagingUnits)
          : (dispatchingOrder.packSizeKg ? Math.ceil((qty * 1000) / dispatchingOrder.packSizeKg) : Math.round(qty * 20)),
        vehicleNumber: selectedVeh?.vehicleNumber || 'GJ-12-BV-9908',
        driverName: selectedVeh?.driverName || 'Ramesh Rabari',
        driverMobile: selectedVeh?.driverPhone || '+91 98250 12345',
        transporterName: selectedVeh?.transporterName || 'Gujarat Freight Logistics',
        dispatchDate: new Date().toISOString().split('T')[0],
        destination: dispatchingOrder.shippingAddress || 'Plant Destination',
        eWayBillNumber: `2410${Math.floor(10000000 + Math.random() * 90000000)}`,
        lrNumber: `LR-2609-${Math.floor(100 + Math.random() * 900)}`,
        freightAmountRs: 12500,
        freightPaidBy: 'Customer',
        remarks: `Dispatch of ${qty} MT against Sales Order ${dispatchingOrder.orderNumber}`
      });

      showToast(`Dispatch challan created for ${qty} MT (Order ${dispatchingOrder.orderNumber})`, 'success');
      setDispatchingOrder(null);
    } catch (err) {
      console.error('Failed to create dispatch:', err);
      setDispatchError('Failed to create dispatch challan. Please try again.');
    } finally {
      setIsSubmittingDispatch(false);
    }
  };

  const [sendingProductionOrderId, setSendingProductionOrderId] = useState<string | null>(null);

  const handleSendForProduction = async (so: any) => {
    setSendingProductionOrderId(so.id);
    try {
      createProductionOrderFromSO(so.id);
      showToast(`Sales Order ${so.orderNumber} sent for production. Production Order created!`, 'success');
    } catch (err) {
      console.error('Failed to send order for production:', err);
      showToast('Unable to send order for production', 'error');
    } finally {
      setSendingProductionOrderId(null);
    }
  };
  const [stageFilter, setStageFilter] = useState<string>('All');
  const [selectedProduct, setSelectedProduct] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  // Sales Orders Summary filters & pagination
  const [orderSearch, setOrderSearch] = useState('');
  const [orderBranchFilter, setOrderBranchFilter] = useState<string>('All');
  const [orderMonthFilter, setOrderMonthFilter] = useState<string>('All');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('All');
  const [orderSortBy, setOrderSortBy] = useState<string>('date-desc');
  const [visibleOrdersCount, setVisibleOrdersCount] = useState<number>(50);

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

  // Edit, Create, Delete & Lost Reason modal states
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [isCreateLeadOpen, setIsCreateLeadOpen] = useState(false);
  const [leadForLostReason, setLeadForLostReason] = useState<Lead | null>(null);
  const [deletingLeadId, setDeletingLeadId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<LeadStage | null>(null);

  const handleStageChangeRequest = async (lead: Lead, targetStage: LeadStage) => {
    if (lead.status === targetStage) return;

    if (targetStage === 'Lost') {
      // Must prompt for Lost Reason dialog before completing transition
      setLeadForLostReason(lead);
      return;
    }

    try {
      await updateLead(lead.id, { status: targetStage });
    } catch (err) {
      console.error('Failed to change lead stage:', err);
    }
  };

  const handleConfirmLost = async (reason: string) => {
    if (!leadForLostReason) return;
    await updateLead(leadForLostReason.id, {
      status: 'Lost',
      lostReason: reason
    });
    setLeadForLostReason(null);
  };

  const handleDragStart = (e: React.DragEvent, leadId: string) => {
    e.dataTransfer.setData('text/plain', leadId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedLeadId(leadId);
  };

  const handleDragOver = (e: React.DragEvent, stage: LeadStage) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverStage !== stage) {
      setDragOverStage(stage);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, targetStage: LeadStage) => {
    e.preventDefault();
    setDragOverStage(null);
    const leadId = e.dataTransfer.getData('text/plain') || draggedLeadId;
    setDraggedLeadId(null);
    if (!leadId) return;

    const lead = leads.find((l) => l.id === leadId);
    if (!lead) return;

    handleStageChangeRequest(lead, targetStage);
  };

  const stages: LeadStage[] = [
    'New',
    'Contacted',
    'Follow-up',
    'Quotation',
    'Negotiation',
    'Won',
    'Lost'
  ];

  const filteredLeads = sortByLatest(leads.filter(l => {
    const matchesStage = stageFilter === 'All' || l.status === stageFilter;
    const searchLower = searchTerm.trim().toLowerCase();
    const matchesSearch = !searchLower ||
      (l.leadName && l.leadName.toLowerCase().includes(searchLower)) ||
      (l.company && l.company.toLowerCase().includes(searchLower)) ||
      (l.productInterested && l.productInterested.toLowerCase().includes(searchLower)) ||
      (l.contactPerson && l.contactPerson.toLowerCase().includes(searchLower));

    const matchesProduct = selectedProduct === 'All' || (() => {
      const selectedProd = products.find(p => p.id === selectedProduct || p.productName.toLowerCase() === selectedProduct.toLowerCase());
      const targetName = selectedProd ? selectedProd.productName.toLowerCase().trim() : selectedProduct.toLowerCase().trim();
      const leadProd = (l.productInterested || '').toLowerCase().trim();
      return leadProd === targetName || l.productInterested === selectedProduct;
    })();

    return matchesStage && matchesSearch && matchesProduct;
  }));

  const isFilterActive = selectedProduct !== 'All' || stageFilter !== 'All';
  const selectedProductObj = products.find(p => p.id === selectedProduct || p.productName === selectedProduct);
  const selectedProductName = selectedProductObj ? selectedProductObj.productName : selectedProduct;

  const totalPipelineValue = leads
    .filter(l => l.status !== 'Lost')
    .reduce((acc, curr) => acc + (curr.estimatedValue || 0), 0);

  // Sales Analytics Calculations (live Sales Orders + Historical Sales)
  const combinedSalesOrders = useMemo(() => {
    const liveRows = salesOrders.map(so => ({
      kind: 'live' as const,
      id: so.id,
      orderNumber: so.orderNumber,
      branch: 'Live Order',
      customerName: so.customerName,
      productName: so.productName,
      orderDate: so.orderDate || so.deliveryDate || '',
      totalAmount: Math.round((Number(so.totalAmount) || 0) * 100) / 100,
      status: so.status,
      liveOrder: so,
      historicalSale: null,
    }));

    const histRows = historicalSales.map(h => ({
      kind: 'historical' as const,
      id: h.id,
      orderNumber: h.billNumber,
      branch: h.branch === 'Bhavnagar Sale' ? 'Bhavnagar' : h.branch === 'Palej Sale' ? 'Palej' : (h.branch || 'Historical'),
      customerName: h.customerName,
      productName: h.productName,
      orderDate: h.orderDate || '',
      totalAmount: Math.round((Number(h.totalAmount) || 0) * 100) / 100,
      status: h.status || 'Dispatched',
      liveOrder: null,
      historicalSale: h,
    }));

    return [...liveRows, ...histRows];
  }, [salesOrders, historicalSales]);

  const availableOrderMonths = useMemo(() => {
    const set = new Set<string>();
    combinedSalesOrders.forEach(o => {
      if (o.orderDate && o.orderDate.length >= 7) {
        set.add(o.orderDate.slice(0, 7));
      }
    });
    return Array.from(set).sort().reverse();
  }, [combinedSalesOrders]);

  const formatMonthLabel = (ym: string): string => {
    const [y, m] = ym.split('-');
    const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const idx = parseInt(m, 10) - 1;
    return !isNaN(idx) && names[idx] ? `${names[idx]} ${y}` : ym;
  };

  const filteredCombinedOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return combinedSalesOrders
      .filter(o => {
        if (orderBranchFilter !== 'All' && o.branch !== orderBranchFilter) return false;
        if (orderMonthFilter !== 'All' && !(o.orderDate || '').startsWith(orderMonthFilter)) return false;
        if (orderStatusFilter === 'Pending') {
          if (!['Pending', 'Confirmed', 'Production Required', 'Ready', 'Partially Dispatched', 'In Production'].includes(o.status)) {
            return false;
          }
        } else if (orderStatusFilter === 'Completed') {
          if (!['Dispatched', 'Completed'].includes(o.status)) {
            return false;
          }
        }
        if (q) {
          const match =
            (o.orderNumber || '').toLowerCase().includes(q) ||
            (o.customerName || '').toLowerCase().includes(q) ||
            (o.productName || '').toLowerCase().includes(q) ||
            (o.branch || '').toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (orderSortBy === 'amount-desc') return b.totalAmount - a.totalAmount;
        if (orderSortBy === 'amount-asc') return a.totalAmount - b.totalAmount;
        const tA = a.orderDate ? new Date(a.orderDate).getTime() : 0;
        const tB = b.orderDate ? new Date(b.orderDate).getTime() : 0;
        if (orderSortBy === 'date-asc') {
          if (tA !== tB) return tA - tB;
          return a.id.localeCompare(b.id);
        }
        if (tA !== tB) return tB - tA;
        return b.id.localeCompare(a.id);
      });
  }, [combinedSalesOrders, orderSearch, orderBranchFilter, orderMonthFilter, orderStatusFilter, orderSortBy]);

  const totalSalesOrdersVal = useMemo(
    () => Math.round(filteredCombinedOrders.reduce((sum, so) => sum + (so.totalAmount || 0), 0) * 100) / 100,
    [filteredCombinedOrders]
  );
  const isOrderFilterActive =
    orderSearch.trim() !== '' ||
    orderBranchFilter !== 'All' ||
    orderMonthFilter !== 'All' ||
    orderStatusFilter !== 'All' ||
    orderSortBy !== 'date-desc';

  const historicalBilledVal = useMemo(
    () => Math.round(historicalSales.reduce((sum, h) => sum + (Number(h.totalAmount) || 0), 0) * 100) / 100,
    [historicalSales]
  );
  const totalInvoicedVal = Math.round(
    (invoices.reduce((sum, inv) => sum + (Number(inv.totalInvoiceAmount) || 0), 0) + historicalBilledVal) * 100
  ) / 100;
  const totalPaymentsVal = Math.round(
    (invoices.reduce((sum, inv) => sum + (Number(inv.paidAmount) || 0), 0) + historicalBilledVal) * 100
  ) / 100;
  const totalOutstandingVal = Math.round(
    (invoices.length > 0
      ? invoices.reduce((sum, inv) => sum + (Number(inv.balanceAmount) || 0), 0)
      : customers.reduce((sum, c) => sum + (Number(c.outstandingBalance) || 0), 0)) * 100
  ) / 100;
  const wonLeadsCount = leads.filter(l => l.status === 'Won').length;
  const leadConversionRate = leads.length > 0 ? ((wonLeadsCount / leads.length) * 100).toFixed(1) : '0';

  const isLeadAlreadyCustomer = (lead: Lead) => {
    return customers.some(c =>
      (c.companyName && lead.company && c.companyName.trim().toLowerCase() === lead.company.trim().toLowerCase()) ||
      (c.customerName && lead.leadName && c.customerName.trim().toLowerCase() === lead.leadName.trim().toLowerCase()) ||
      (c.mobile && lead.mobile && c.mobile.replace(/\D/g, '').length >= 10 && lead.mobile.replace(/\D/g, '').length >= 10 && c.mobile.replace(/\D/g, '').slice(-10) === lead.mobile.replace(/\D/g, '').slice(-10))
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <ModuleHeader
        tabs={
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-200 pb-2">
            <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg overflow-x-auto">
              <button
                onClick={() => setActiveTab('pipeline')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${activeTab === 'pipeline' ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                  }`}
              >
                Pipeline Stages ({filteredLeads.length})
              </button>
              <button
                onClick={() => setActiveTab('leads')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${activeTab === 'leads' ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                  }`}
              >
                Lead Directory ({filteredLeads.length})
              </button>
              <button
                onClick={() => setActiveTab('analytics')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${activeTab === 'analytics' ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                  }`}
              >
                Sales Analytics
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              {/* Search Bar */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  placeholder="Search leads..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="text-xs pl-8 pr-7 py-1 bg-white border border-neutral-200 rounded-md w-44 sm:w-52 outline-none text-neutral-800 focus:border-neutral-400 transition-colors"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="absolute right-2 top-1.5 text-neutral-400 hover:text-neutral-600 cursor-pointer"
                    title="Clear search"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Compact Filter Button & Dropdown Popover */}
              <div className="relative" ref={filterRef}>
                <button
                  type="button"
                  id="product-lead-filter-btn"
                  onClick={() => setIsFilterOpen(!isFilterOpen)}
                  className={`px-3 py-1 text-xs font-medium rounded-md flex items-center gap-1.5 border transition-all cursor-pointer ${isFilterActive
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900 shadow-2xs font-semibold'
                      : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50 hover:border-neutral-300'
                    }`}
                  title="Filter leads by product"
                >
                  <Filter className={`w-3.5 h-3.5 ${isFilterActive ? 'text-emerald-700' : 'text-neutral-500'}`} />
                  <span>Filter</span>
                  <ChevronDown className={`w-3 h-3 text-neutral-400 transition-transform duration-200 ${isFilterOpen ? 'rotate-180 text-neutral-700' : ''}`} />
                  {isFilterActive && (
                    <span className="w-2 h-2 rounded-full bg-emerald-600 ring-2 ring-emerald-200" title="Active filters applied" />
                  )}
                </button>

                {/* Dropdown Popover */}
                {isFilterOpen && (
                  <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white rounded-xl shadow-xl border border-neutral-200 p-4 z-40 space-y-3.5 text-xs">
                    <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
                      <div className="flex items-center gap-1.5 font-semibold text-neutral-900">
                        <Filter className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Filter Leads</span>
                      </div>
                      {isFilterActive && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProduct('All');
                            setStageFilter('All');
                          }}
                          className="text-[11px] text-neutral-500 hover:text-rose-600 cursor-pointer transition-colors"
                        >
                          Reset All
                        </button>
                      )}
                    </div>

                    {/* Product Filter Dropdown */}
                    <div className="space-y-1.5">
                      <label htmlFor="lead-product-filter" className="block text-[11px] font-medium text-neutral-700">
                        Product Interested
                      </label>
                      <CustomSelect
                        id="lead-product-filter"
                        value={selectedProduct}
                        onChange={setSelectedProduct}
                        options={[
                          { value: 'All', label: 'All Products (Show All Leads)' },
                          ...products.map(p => ({ value: p.id, label: p.productName }))
                        ]}
                      />
                    </div>

                    {/* Lead Stage Filter */}
                    <div className="space-y-1.5">
                      <label htmlFor="lead-stage-filter" className="block text-[11px] font-medium text-neutral-700">
                        Lead Stage
                      </label>
                      <CustomSelect
                        id="lead-stage-filter"
                        value={stageFilter}
                        onChange={setStageFilter}
                        options={[
                          { value: 'All', label: 'All Stages' },
                          ...stages.map(st => ({ value: st, label: st }))
                        ]}
                      />
                    </div>

                    {/* Popover footer */}
                    <div className="pt-2 border-t border-neutral-100 flex items-center justify-between">
                      <span className="text-[10px] text-neutral-500">
                        Showing {filteredLeads.length} of {leads.length} leads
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
            </div>
          </div>
        }
      >
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-neutral-900">
              CRM, Sales Enquiries &amp; Pipeline
            </h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono">
              ₹{totalPipelineValue.toLocaleString('en-IN')} Pipeline
            </span>
          </div>
          <p className="text-xs text-neutral-500 mt-0.5">
            Manage incoming dealer enquiries, track negotiation stages, and convert qualified leads into Customer Master records.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsCreateLeadOpen(true)}
            className="px-3.5 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Lead</span>
          </button>
        </div>
      </ModuleHeader>

      {/* Active Filter Chips Bar */}
      {isFilterActive && (
        <div className="flex items-center gap-2 flex-wrap text-xs -mt-3">
          <span className="text-[11px] text-neutral-500 font-medium">Active filters:</span>
          {selectedProduct !== 'All' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-medium">
              <span>Product: <strong>{selectedProductName}</strong></span>
              <button
                type="button"
                onClick={() => setSelectedProduct('All')}
                className="hover:bg-emerald-100 rounded-full p-0.5 text-emerald-700 cursor-pointer"
                title="Clear product filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {stageFilter !== 'All' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 text-[11px] font-medium">
              <span>Stage: <strong>{stageFilter}</strong></span>
              <button
                type="button"
                onClick={() => setStageFilter('All')}
                className="hover:bg-blue-100 rounded-full p-0.5 text-blue-700 cursor-pointer"
                title="Clear stage filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setSelectedProduct('All');
              setStageFilter('All');
            }}
            className="text-[11px] text-neutral-500 hover:text-neutral-800 underline cursor-pointer ml-1"
          >
            Clear all
          </button>
        </div>
      )}

      {/* PIPELINE KANBAN VIEW (RESPONSIVE FLEX ROW TO PREVENT OVERLAP) */}
      {activeTab === 'pipeline' && (
        <div className="flex overflow-x-auto gap-4 pb-4 items-start w-full">
          {stages.map(st => {
            const stageLeads = filteredLeads.filter(l => l.status === st);
            const stageTotal = stageLeads.reduce((acc, curr) => acc + (curr.estimatedValue || 0), 0);

            return (
              <div
                key={st}
                onDragOver={(e) => handleDragOver(e, st)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, st)}
                className={`border rounded-xl p-3 flex flex-col w-64 min-w-[250px] shrink-0 transition-all ${dragOverStage === st
                    ? 'bg-neutral-200/90 border-neutral-400 ring-2 ring-neutral-400/40 shadow-xs'
                    : 'bg-neutral-100/70 border-neutral-200'
                  }`}
              >
                <div className="flex items-center justify-between pb-2 border-b border-neutral-200">
                  <div className="font-semibold text-xs text-neutral-900">{st}</div>
                  <span className="text-[10px] font-mono bg-white px-1.5 py-0.2 rounded border border-neutral-200 font-bold">
                    {stageLeads.length}
                  </span>
                </div>
                <div className="text-[10px] text-neutral-500 font-mono mt-1">
                  ₹{stageTotal.toLocaleString('en-IN')}
                </div>

                <div className="space-y-2 mt-3 flex-1 overflow-y-auto max-h-[500px]">
                  {stageLeads.map((lead) => (
                    <div
                      key={lead.id}
                      draggable={true}
                      onDragStart={(e) => handleDragStart(e, lead.id)}
                      className="bg-white border border-neutral-200 rounded-lg p-3 hover:border-neutral-300 shadow-2xs text-xs space-y-1.5 relative group cursor-grab active:cursor-grabbing transition-all hover:shadow-xs"
                    >
                      <div className="flex items-start justify-between">
                        <div className="font-bold text-neutral-900 truncate pr-2" title={lead.company}>
                          {lead.company}
                        </div>
                        <div className="flex items-center gap-1.5 opacity-80 group-hover:opacity-100 shrink-0">
                          <button
                            onClick={() => setEditingLead(lead)}
                            title="Edit Lead"
                            className="p-1 bg-white border border-neutral-300 hover:bg-neutral-100 rounded text-neutral-700 cursor-pointer shadow-2xs"
                          >
                            <Edit className="w-3 h-3 text-neutral-600" />
                          </button>
                          <button
                            onClick={() => setDeletingLeadId(lead.id)}
                            title="Delete Lead"
                            className="p-1 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded text-rose-700 cursor-pointer shadow-2xs"
                          >
                            <Trash2 className="w-3 h-3 text-rose-600" />
                          </button>
                        </div>
                      </div>
                      <div className="text-[11px] text-neutral-600 truncate" title={`${lead.contactPerson || lead.leadName} · ${lead.address || lead.location}`}>
                        {lead.contactPerson || lead.leadName} · {lead.address || lead.location || 'Location not set'}
                      </div>
                      {lead.email && (
                        <div className="text-[10px] text-neutral-400 truncate" title={lead.email}>
                          {lead.email}
                        </div>
                      )}
                      <div className="text-[11px] text-emerald-800 font-medium truncate" title={lead.productInterested}>
                        {lead.productInterested}
                      </div>
                      <div className="flex justify-between items-center text-[10px] font-mono text-neutral-500 pt-1 border-t border-neutral-100">
                        <span>{lead.expectedQuantityMT} MT</span>
                        <span className="font-bold text-neutral-900">
                          ₹{(lead.estimatedValue || 0).toLocaleString('en-IN')}
                        </span>
                      </div>

                      {lead.status === 'Won' ? (
                        isLeadAlreadyCustomer(lead) ? (
                          <div className="w-full mt-2 py-1 px-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded text-[10px] font-semibold flex items-center justify-between">
                            <span className="flex items-center gap-1">
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Active Customer</span>
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveModule('Customers');
                              }}
                              className="text-[9.5px] text-emerald-700 hover:text-emerald-950 underline font-medium cursor-pointer"
                              title="View in Customer Master"
                            >
                              View Master
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => convertLeadToCustomer(lead.id)}
                            className="w-full mt-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-medium flex items-center justify-center gap-1 cursor-pointer transition-colors"
                          >
                            <UserPlus className="w-3 h-3" />
                            <span>Convert to Customer</span>
                          </button>
                        )
                      ) : lead.status === 'Lost' ? (
                        <div className="mt-1.5 p-1.5 bg-rose-50 border border-rose-200 rounded text-[10px] text-rose-800 space-y-0.5">
                          <div className="font-semibold flex items-center justify-between">
                            <span>Lost Reason:</span>
                            <button
                              type="button"
                              onClick={() => setLeadForLostReason(lead)}
                              className="text-[9px] underline hover:text-rose-950 cursor-pointer"
                            >
                              Update
                            </button>
                          </div>
                          <div className="truncate text-rose-900 font-normal" title={lead.lostReason}>
                            {lead.lostReason || <span className="italic text-rose-400">No reason recorded</span>}
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between text-[10px] text-neutral-400 mt-1 pt-1 border-t border-neutral-50">
                          <span className="truncate">
                            Rep: {(lead.salesperson || 'Unassigned').split(' ')[0]}
                          </span>
                          <span className="truncate text-neutral-500 font-mono text-[9.5px]">
                            {lead.followUpDate
                              ? `Next: ${lead.followUpDate}${lead.followUpTime ? ` @ ${lead.followUpTime}` : ''}`
                              : 'No date'}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                  {stageLeads.length === 0 && (
                    <div className="text-center py-6 text-[11px] text-neutral-400 italic">
                      Empty stage
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* LEADS TABLE VIEW */}
      {activeTab === 'leads' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-2xs">
              <div className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">Active Pipeline Value</div>
              <div className="text-xl font-bold font-mono text-emerald-800 mt-1">₹{totalPipelineValue.toLocaleString('en-IN')}</div>
              <div className="text-[10px] text-neutral-400 mt-1">{leads.filter(l => l.status !== 'Lost').length} Active Leads in Pipeline</div>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-2xs">
              <div className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">Lead Win Conversion Rate</div>
              <div className="text-xl font-bold font-mono text-emerald-700 mt-1">{leadConversionRate}%</div>
              <div className="text-[10px] text-neutral-400 mt-1">{wonLeadsCount} Won / {leads.length} Total Leads</div>
            </div>
          </div>

          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-xs text-left min-w-[800px]">
                  <thead>
                    <tr className="bg-neutral-50 border-b border-neutral-200 font-semibold text-neutral-600 whitespace-nowrap">
                      <th className="p-3">Company &amp; Contact</th>
                      <th className="p-3">Address / Location</th>
                      <th className="p-3">Product Required</th>
                      <th className="p-3 text-right">Qty (MT)</th>
                      <th className="p-3 text-right">Est. Value (₹)</th>
                      <th className="p-3">Follow-up</th>
                      <th className="p-3">Stage</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 whitespace-nowrap">
                    {filteredLeads.map((l) => (
                      <tr key={l.id} className="hover:bg-neutral-50/70 transition-colors">
                        <td className="p-3">
                          <div className="font-bold text-neutral-900">{l.company}</div>
                          <div className="text-[11px] text-neutral-500">
                            {l.contactPerson || l.leadName} · {l.mobile}
                          </div>
                          {l.email && (
                            <div className="text-[10px] text-neutral-400 font-mono">
                              {l.email}
                            </div>
                          )}
                        </td>
                        <td className="p-3 text-neutral-700 max-w-[160px] truncate" title={l.address || l.location}>
                          {l.address || l.location || '-'}
                        </td>
                        <td className="p-3 font-medium text-neutral-900">{l.productInterested}</td>
                        <td className="p-3 text-right font-mono tabular-nums">{l.expectedQuantityMT} MT</td>
                        <td className="p-3 text-right font-mono tabular-nums font-bold text-neutral-900">
                          ₹{l.estimatedValue.toLocaleString('en-IN')}
                        </td>
                        <td className="p-3 text-neutral-600 text-[11px]">
                          {l.followUpDate ? (
                            <div className="font-mono">
                              <div>{l.followUpDate}</div>
                              {l.followUpTime && (
                                <div className="text-[10px] text-neutral-400">@ {l.followUpTime}</div>
                              )}
                            </div>
                          ) : (
                            <span className="text-neutral-400">-</span>
                          )}
                        </td>
                        <td className="p-3">
                          <div className="flex flex-col gap-1 items-start">
                            <CustomSelect
                              value={l.status}
                              onChange={(val) => handleStageChangeRequest(l, val as LeadStage)}
                              className="w-32"
                              buttonClassName={`text-[10px] font-semibold px-2 py-0.5 rounded uppercase tracking-wider ${l.status === 'Won'
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                  : l.status === 'Negotiation'
                                    ? 'bg-blue-100 text-blue-800 border-blue-300'
                                    : l.status === 'Lost'
                                      ? 'bg-rose-100 text-rose-800 border-rose-300'
                                      : 'bg-amber-100 text-amber-800 border-amber-300'
                                }`}
                              menuClassName="w-36"
                              options={stages}
                            />
                            {l.status === 'Lost' && (
                              <div className="flex items-center gap-1 mt-0.5">
                                <span
                                  className="text-[10px] text-rose-700 bg-rose-50 px-1.5 py-0.2 rounded border border-rose-200 max-w-[140px] truncate"
                                  title={l.lostReason || 'No reason recorded'}
                                >
                                  {l.lostReason || 'Reason not recorded'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setLeadForLostReason(l)}
                                  className="text-[9px] text-rose-600 hover:text-rose-800 underline cursor-pointer"
                                  title="Edit lost reason"
                                >
                                  Edit
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setEditingLead(l)}
                              className="p-1 bg-white border border-neutral-300 hover:bg-neutral-100 rounded text-neutral-700 cursor-pointer shadow-2xs"
                              title="Edit Lead Details"
                            >
                              <Edit className="w-3.5 h-3.5 text-neutral-600" />
                            </button>
                            {!isLeadAlreadyCustomer(l) && l.status !== 'Won' && (
                              <button
                                onClick={() => convertLeadToCustomer(l.id)}
                                className="px-2 py-1 bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 rounded text-[11px] font-medium text-emerald-800 cursor-pointer"
                                title="Convert to Customer Master"
                              >
                                Convert
                              </button>
                            )}
                            {isLeadAlreadyCustomer(l) && (
                              <span className="px-2 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded text-[10px] font-semibold flex items-center gap-1">
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span>Customer</span>
                              </span>
                            )}
                            {l.status !== 'Lost' && (
                              <button
                                onClick={() => setLeadForLostReason(l)}
                                className="px-2 py-1 bg-neutral-50 border border-neutral-200 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 rounded text-[11px] font-medium text-neutral-600 cursor-pointer transition-colors"
                                title="Move to Lost"
                              >
                                Mark Lost
                              </button>
                            )}
                            <button
                              onClick={() => setDeletingLeadId(l.id)}
                              className="p-1 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded text-rose-700 cursor-pointer shadow-2xs"
                              title="Delete Lead"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredLeads.length === 0 && (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-neutral-500">
                          <p className="mb-2 text-xs">
                            {selectedProduct !== 'All' || searchTerm || isFilterActive
                              ? 'No leads matching the selected filter criteria.'
                              : 'No leads found.'}
                          </p>
                          <div className="flex items-center justify-center gap-2">
                            {(isFilterActive || searchTerm) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedProduct('All');
                                  setStageFilter('All');
                                  setSearchTerm('');
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-neutral-800 hover:bg-neutral-900 text-white rounded-md text-xs font-semibold cursor-pointer shadow-xs"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Clear Filters</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setIsCreateLeadOpen(true)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-xs font-semibold cursor-pointer shadow-xs"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Add First Lead</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
      )}

      {/* SALES ANALYTICS VIEW */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-2xs">
              <div className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">Total Billed Revenue</div>
              <div className="text-xl font-bold font-mono text-blue-800 mt-1">
                ₹{totalInvoicedVal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </div>
              <div className="text-[10px] text-neutral-400 mt-1">
                {invoices.length + historicalSales.length} Sales Bills ({historicalSales.length} Historical + {invoices.length} Live Invoices)
              </div>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-2xs">
              <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">Collected Payments</div>
              <div className="text-xl font-bold font-mono text-emerald-700 mt-1">
                ₹{totalPaymentsVal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </div>
              <div className="text-[10px] text-neutral-400 mt-1">
                Settled &amp; Payment Received ({historicalSales.length} Historical Bills + {invoices.filter(i => (i.paidAmount || 0) > 0).length} Live)
              </div>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-2xs">
              <div className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider">Outstanding Receivables Balance</div>
              <div className="text-xl font-bold font-mono text-amber-700 mt-1">
                ₹{totalOutstandingVal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </div>
              <div className="text-[10px] text-neutral-400 mt-1">Pending Receivables Balance</div>
            </div>
          </div>

          <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-4 w-full">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-neutral-100 pb-2 gap-2">
              <div className="flex items-center gap-3 flex-wrap">
                <h3 className="font-bold text-xs uppercase tracking-wider text-neutral-900">
                  Sales Orders Summary
                </h3>
                <span className="text-[11px] font-mono font-semibold text-neutral-700 bg-neutral-100 px-2 py-0.5 rounded border border-neutral-200">
                  Booked Value: ₹{totalSalesOrdersVal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                </span>
              </div>
              <span className="text-[11px] font-mono text-neutral-500">
                {isOrderFilterActive
                  ? `${filteredCombinedOrders.length} of ${combinedSalesOrders.length} Orders`
                  : `${combinedSalesOrders.length} Total Orders`}
              </span>
            </div>

            {/* Filter Toolbar */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  placeholder="Search bill/order #, customer, product..."
                  value={orderSearch}
                  onChange={(e) => {
                    setOrderSearch(e.target.value);
                    setVisibleOrdersCount(50);
                  }}
                  className="text-xs pl-8 pr-7 py-1.5 bg-white border border-neutral-200 rounded-md w-full outline-none text-neutral-800 focus:border-neutral-400 transition-colors"
                />
                {orderSearch && (
                  <button
                    type="button"
                    onClick={() => setOrderSearch('')}
                    className="absolute right-2 top-2 text-neutral-400 hover:text-neutral-600 cursor-pointer"
                    title="Clear search"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="w-36">
                <CustomSelect
                  value={orderBranchFilter}
                  onChange={(val) => {
                    setOrderBranchFilter(val);
                    setVisibleOrdersCount(50);
                  }}
                  options={[
                    { value: 'All', label: 'All Plants / Sources' },
                    { value: 'Bhavnagar', label: 'Bhavnagar Sale' },
                    { value: 'Palej', label: 'Palej Sale' },
                    { value: 'Live Order', label: 'Live Orders' },
                  ]}
                />
              </div>

              <div className="w-32">
                <CustomSelect
                  value={orderMonthFilter}
                  onChange={(val) => {
                    setOrderMonthFilter(val);
                    setVisibleOrdersCount(50);
                  }}
                  options={[
                    { value: 'All', label: 'All Months' },
                    ...availableOrderMonths.map(m => ({ value: m, label: formatMonthLabel(m) })),
                  ]}
                />
              </div>

              <div className="w-32">
                <CustomSelect
                  value={orderStatusFilter}
                  onChange={(val) => {
                    setOrderStatusFilter(val);
                    setVisibleOrdersCount(50);
                  }}
                  options={[
                    { value: 'All', label: 'All Status' },
                    { value: 'Pending', label: 'Pending / Active' },
                    { value: 'Completed', label: 'Completed' },
                  ]}
                />
              </div>

              <div className="w-36">
                <CustomSelect
                  value={orderSortBy}
                  onChange={(val) => setOrderSortBy(val)}
                  options={[
                    { value: 'date-desc', label: 'Date: Newest First' },
                    { value: 'date-asc', label: 'Date: Oldest First' },
                    { value: 'amount-desc', label: 'Amount: High to Low' },
                    { value: 'amount-asc', label: 'Amount: Low to High' },
                  ]}
                />
              </div>

              {isOrderFilterActive && (
                <button
                  type="button"
                  onClick={() => {
                    setOrderSearch('');
                    setOrderBranchFilter('All');
                    setOrderMonthFilter('All');
                    setOrderStatusFilter('All');
                    setOrderSortBy('date-desc');
                    setVisibleOrdersCount(50);
                  }}
                  className="px-2.5 py-1.5 text-[11px] font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md cursor-pointer transition-colors"
                >
                  Reset
                </button>
              )}
            </div>

            {/* Order status metrics grid */}
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2 bg-neutral-50 rounded border border-neutral-200">
                <div className="text-[10px] text-neutral-500 font-medium">Recent (30 Days)</div>
                <div className="font-bold font-mono text-neutral-900 mt-0.5">
                  {filteredCombinedOrders.filter(so => {
                    if (!so.orderDate) return false;
                    const orderTime = new Date(so.orderDate).getTime();
                    const thirtyDaysAgo = Date.now() - 30 * 86400000;
                    return !isNaN(orderTime) && orderTime >= thirtyDaysAgo;
                  }).length}
                </div>
              </div>
              <div className="p-2 bg-amber-50 rounded border border-amber-200 text-amber-900">
                <div className="text-[10px] text-amber-700 font-medium">Pending / Unfulfilled</div>
                <div className="font-bold font-mono text-amber-900 mt-0.5">
                  {filteredCombinedOrders.filter(so => ['Pending', 'Confirmed', 'Production Required', 'Ready', 'Partially Dispatched', 'In Production'].includes(so.status)).length}
                </div>
              </div>
              <div className="p-2 bg-emerald-50 rounded border border-emerald-200 text-emerald-900">
                <div className="text-[10px] text-emerald-700 font-medium">Completed</div>
                <div className="font-bold font-mono text-emerald-900 mt-0.5">
                  {filteredCombinedOrders.filter(so => ['Dispatched', 'Completed'].includes(so.status)).length}
                </div>
              </div>
            </div>

            {/* Sales orders list table */}
            <div className="border border-neutral-200 rounded-lg overflow-hidden">
              <div className="max-h-[460px] overflow-y-auto overflow-x-auto">
                <table className="w-full text-xs text-left min-w-[850px]">
                    <thead>
                      <tr className="bg-neutral-50 border-b border-neutral-200 font-semibold text-neutral-600 whitespace-nowrap sticky top-0 z-10">
                        <th className="p-2.5 sm:p-3">Order</th>
                        <th className="p-2.5 sm:p-3">Customer</th>
                        <th className="p-2.5 sm:p-3">Date</th>
                        <th className="p-2.5 sm:p-3 text-right">Total (₹)</th>
                        <th className="p-2.5 sm:p-3 text-right">Dispatched</th>
                        <th className="p-2.5 sm:p-3 text-right">Remaining</th>
                        <th className="p-2.5 sm:p-3">Status</th>
                        <th className="p-2.5 sm:p-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 whitespace-nowrap">
                      {filteredCombinedOrders.slice(0, visibleOrdersCount).map(item => {
                        if (item.kind === 'historical' && item.historicalSale) {
                          const h = item.historicalSale;
                          const qty = Number(h.quantity) || 0;
                          const unitLabel = h.unit === 'Mixed' ? '' : (h.unit || 'MT');
                          const qtyText = unitLabel ? `${qty} ${unitLabel}` : `${qty}`;
                          const zeroText = unitLabel ? `0 ${unitLabel}` : '0';
                          const totalAmt = Math.round((Number(h.totalAmount) || 0) * 100) / 100;

                          return (
                            <tr key={h.id} className="hover:bg-neutral-50/50">
                              <td className="p-2.5 sm:p-3">
                                <div className="font-mono font-bold text-neutral-900">{h.billNumber}</div>
                                <span className={`inline-block mt-0.5 text-[9px] font-semibold px-1.5 py-0.2 rounded uppercase ${
                                  item.branch === 'Bhavnagar'
                                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                    : 'bg-teal-50 text-teal-700 border border-teal-200'
                                }`}>
                                  {item.branch}
                                </span>
                              </td>
                              <td className="p-2.5 sm:p-3">
                                <div className="text-neutral-900 font-medium">{h.customerName}</div>
                                <div className="text-[11px] text-neutral-500 truncate max-w-[240px]" title={h.productName}>
                                  {h.productName}
                                </div>
                                {h.bardanBags && h.bardanBags > 0 ? (
                                  <div className="text-[10px] text-emerald-700 font-medium">
                                    + {h.bardanBags.toLocaleString('en-IN')} Bags Bardan
                                  </div>
                                ) : null}
                              </td>
                              <td className="p-2.5 sm:p-3 text-neutral-500 font-mono text-[11px]">{h.orderDate}</td>
                              <td className="p-2.5 sm:p-3 text-right">
                                <div className="font-mono font-bold text-neutral-900">
                                  ₹{totalAmt.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                                </div>
                                <div className="text-[10px] text-neutral-400 font-mono">{qtyText}</div>
                              </td>
                              <td className="p-2.5 sm:p-3 text-right">
                                <div className="font-mono font-bold text-blue-800">{qtyText}</div>
                                <div className="text-[10px] font-mono text-blue-600">
                                  ₹{totalAmt.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                                </div>
                              </td>
                              <td className="p-2.5 sm:p-3 text-right">
                                <div className="font-mono font-bold text-emerald-700">{zeroText}</div>
                                <div className="text-[10px] font-semibold text-emerald-600">Fulfilled</div>
                              </td>
                              <td className="p-2.5 sm:p-3">
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded uppercase bg-blue-100 text-blue-800">
                                  {h.status || 'Dispatched'}
                                </span>
                              </td>
                              <td className="p-2.5 sm:p-3 text-center">
                                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 inline-flex items-center gap-1">
                                  <Check className="w-3 h-3" />
                                  <span>Dispatched</span>
                                </span>
                              </td>
                            </tr>
                          );
                        }

                        const so = item.liveOrder!;
                        const targetProd = products.find(p => p.id === so.productId || p.productName?.toLowerCase().trim() === (so.productName || '').toLowerCase().trim());
                        const physicalStock = targetProd ? Number(targetProd.currentStockMT) : 0;
                        const totalQty = Number(so.quantityMT) || 0;
                        const dispatchedQty = Number(so.dispatchedQuantityMT) || 0;
                        const remainingQty = so.remainingQuantityMT !== undefined ? Number(so.remainingQuantityMT) : Math.max(0, totalQty - dispatchedQty);

                        const ratePerMT = so.ratePerMT || (so.totalAmount / (totalQty || 1));
                        const dispatchedVal = Math.round(dispatchedQty * ratePerMT * (1 + (so.taxPercent || 5) / 100));
                        const remainingVal = Math.max(0, so.totalAmount - dispatchedVal);

                        const isStockAvailable = physicalStock > 0;
                        const isInProduction = so.status === 'In Production';
                        const isProductionRequired = (so.status === 'Production Required' || (!isStockAvailable && so.status !== 'Ready' && so.status !== 'Confirmed' && so.status !== 'Partially Dispatched' && so.status !== 'Dispatched' && so.status !== 'Completed')) && !isInProduction;

                        const canReadyToDispatch = remainingQty > 0 && isStockAvailable && !isInProduction && !isProductionRequired && so.status !== 'Completed' && so.status !== 'Cancelled';

                        return (
                          <tr key={so.id} className="hover:bg-neutral-50/50">
                            <td className="p-2.5 sm:p-3 font-mono font-bold text-neutral-900">{so.orderNumber}</td>
                            <td className="p-2.5 sm:p-3">
                              <div className="text-neutral-900 font-medium">{so.customerName}</div>
                              <div className="text-[11px] text-neutral-500 truncate max-w-[200px]" title={so.productName}>
                                {so.productName}
                              </div>
                              {so.packagingMaterial && (
                                <div className="text-[10px] text-emerald-700 font-medium">
                                  📦 {so.packagingMaterial} ({so.packagingUnits || Math.ceil((so.quantityMT * 1000) / (so.packSizeKg || 40))} units)
                                </div>
                              )}
                            </td>
                            <td className="p-2.5 sm:p-3 text-neutral-500 font-mono text-[11px]">{so.orderDate}</td>
                            <td className="p-2.5 sm:p-3 text-right">
                              <div className="font-mono font-bold text-neutral-900">₹{(so.totalAmount || 0).toLocaleString('en-IN')}</div>
                              <div className="text-[10px] text-neutral-400 font-mono">{totalQty} MT</div>
                            </td>
                            <td className="p-2.5 sm:p-3 text-right">
                              {dispatchedQty > 0 ? (
                                <div>
                                  <div className="font-mono font-bold text-blue-800">{dispatchedQty} MT</div>
                                  <div className="text-[10px] font-mono text-blue-600">₹{dispatchedVal.toLocaleString('en-IN')}</div>
                                </div>
                              ) : (
                                <span className="text-neutral-400 font-mono text-xs">0 MT</span>
                              )}
                            </td>
                            <td className="p-2.5 sm:p-3 text-right">
                              {remainingQty > 0 ? (
                                <div>
                                  <div className="font-mono font-bold text-neutral-900">{remainingQty} MT</div>
                                  <div className="text-[10px] font-mono text-amber-700 font-semibold">₹{remainingVal.toLocaleString('en-IN')}</div>
                                </div>
                              ) : (
                                <div>
                                  <div className="font-mono font-bold text-emerald-700">0 MT</div>
                                  <div className="text-[10px] font-semibold text-emerald-600">Fulfilled</div>
                                </div>
                              )}
                            </td>
                            <td className="p-2.5 sm:p-3">
                              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded uppercase ${
                                so.status === 'Completed' || remainingQty === 0 ? 'bg-emerald-100 text-emerald-800' :
                                so.status === 'Dispatched' ? 'bg-blue-100 text-blue-800' :
                                so.status === 'Partially Dispatched' ? 'bg-cyan-100 text-cyan-800 border border-cyan-200' :
                                so.status === 'Ready' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold' :
                                so.status === 'In Production' ? 'bg-amber-100 text-amber-900 border border-amber-300 font-semibold' :
                                so.status === 'Production Required' || physicalStock <= 0 ? 'bg-amber-100 text-amber-900 border border-amber-200' :
                                'bg-neutral-100 text-neutral-700'
                              }`}>
                                {remainingQty === 0 ? 'Fulfilled' : so.status}
                              </span>
                            </td>
                            <td className="p-2.5 sm:p-3 text-center">
                              {canReadyToDispatch ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenDispatchModal(so)}
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold transition-colors inline-flex items-center gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap"
                                  title="Allocate quantity to dispatch"
                                >
                                  <Truck className="w-3.5 h-3.5" />
                                  <span>Ready to Dispatch</span>
                                </button>
                              ) : isInProduction ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveModule('Production');
                                    navigate('/production');
                                  }}
                                  className="px-2.5 py-1 bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-300 rounded text-[11px] font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-2xs"
                                  title="Order is currently in production. Click to view in Production module."
                                >
                                  <Cog className="w-3.5 h-3.5 animate-spin" />
                                  <span>In Production</span>
                                </button>
                              ) : isProductionRequired ? (
                                <button
                                  type="button"
                                  disabled={sendingProductionOrderId === so.id}
                                  onClick={() => handleSendForProduction(so)}
                                  className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded text-[11px] font-semibold transition-colors inline-flex items-center gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap"
                                  title="Send this sales order for production"
                                >
                                  {sendingProductionOrderId === so.id ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Factory className="w-3.5 h-3.5" />
                                  )}
                                  <span>Send for Production</span>
                                </button>
                              ) : remainingQty === 0 ? (
                                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 inline-flex items-center gap-1">
                                  <Check className="w-3 h-3" />
                                  <span>Dispatched</span>
                                </span>
                              ) : (
                                <span className="text-neutral-400 text-xs">-</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                      {filteredCombinedOrders.length === 0 && (
                        <tr>
                          <td colSpan={8} className="p-8 text-center text-neutral-500">
                            <p className="mb-2 text-xs">No Sales Orders found.</p>
                            {!isOrderFilterActive && (
                              <button
                                type="button"
                                onClick={() => {
                                  setQuickAddType('Sales Order');
                                  setIsQuickAddOpen(true);
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-xs font-semibold cursor-pointer shadow-xs"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Create First Sales Order</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                {filteredCombinedOrders.length > visibleOrdersCount && (
                  <div className="flex items-center justify-between px-3 py-2 bg-neutral-50 border-t border-neutral-200 text-xs">
                    <span className="text-neutral-500 font-mono">
                      Showing {visibleOrdersCount} of {filteredCombinedOrders.length} orders
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setVisibleOrdersCount(c => c + 50)}
                        className="px-2.5 py-1 bg-white hover:bg-neutral-100 border border-neutral-200 rounded font-medium text-neutral-700 cursor-pointer"
                      >
                        Show +50 More
                      </button>
                      <button
                        type="button"
                        onClick={() => setVisibleOrdersCount(filteredCombinedOrders.length)}
                        className="px-2.5 py-1 bg-neutral-900 hover:bg-neutral-800 text-white rounded font-medium cursor-pointer"
                      >
                        Show All ({filteredCombinedOrders.length})
                      </button>
                    </div>
                  </div>
                )}
            </div>
          </div>
        </div>
      )}

      {/* Ready to Dispatch Modal */}
      {dispatchingOrder && (() => {
        const total = Number(dispatchingOrder.quantityMT) || 0;
        const alreadyDispatched = Number(dispatchingOrder.dispatchedQuantityMT) || 0;
        const remainingOrder = dispatchingOrder.remainingQuantityMT !== undefined
          ? Number(dispatchingOrder.remainingQuantityMT)
          : Math.max(0, total - alreadyDispatched);

        const targetProd = products.find(p => p.id === dispatchingOrder.productId || p.productName?.toLowerCase().trim() === (dispatchingOrder.productName || '').toLowerCase().trim());
        const physicalStock = targetProd ? Number(targetProd.currentStockMT) : 0;
        const maxDispatchable = Math.min(remainingOrder, physicalStock);

        const enteredQty = parseFloat(dispatchQuantityInput);
        const hasInput = dispatchQuantityInput.trim() !== '' && !isNaN(enteredQty);
        const isExceedingRemaining = hasInput && enteredQty > remainingOrder;
        const isExceedingStock = hasInput && !isExceedingRemaining && enteredQty > physicalStock;
        const isInvalidOrZero = hasInput && enteredQty <= 0;
        const isValidDispatch = hasInput && enteredQty > 0 && !isExceedingRemaining && !isExceedingStock;

        const rate = dispatchingOrder.ratePerMT || (dispatchingOrder.totalAmount / (total || 1));
        const estValue = isValidDispatch ? Math.round(enteredQty * rate * (1 + (dispatchingOrder.taxPercent || 5) / 100)) : 0;
        const newRemaining = isValidDispatch ? Math.max(0, Number((remainingOrder - enteredQty).toFixed(2))) : remainingOrder;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-xl border border-neutral-200 w-full max-w-xl overflow-hidden flex flex-col max-h-[90vh]">
              {/* Modal Header */}
              <div className="p-5 border-b border-neutral-200 flex items-center justify-between bg-neutral-50/50">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200">
                    <Truck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-neutral-900">
                      Ready to Dispatch: {dispatchingOrder.orderNumber}
                    </h3>
                    <p className="text-xs text-neutral-500">
                      Allocate dispatch quantity (full or partial delivery)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDispatchingOrder(null)}
                  className="text-neutral-400 hover:text-neutral-700 p-1 rounded-md transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-5 space-y-4 overflow-y-auto">
                {/* Non-editable Sales Order Details */}
                <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-3.5 space-y-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                    Sales Order Details (Read-only)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <span className="text-neutral-500 block text-[11px]">Customer</span>
                      <span className="font-semibold text-neutral-900 block truncate" title={dispatchingOrder.customerName}>
                        {dispatchingOrder.customerName}
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[11px]">Product</span>
                      <span className="font-semibold text-neutral-900 block truncate" title={dispatchingOrder.productName}>
                        {dispatchingOrder.productName}
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[11px]">Order Date</span>
                      <span className="font-mono text-neutral-800 block">
                        {dispatchingOrder.orderDate}
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[11px]">Total Order Qty</span>
                      <span className="font-mono font-bold text-neutral-900 block">
                        {total} MT (₹{dispatchingOrder.totalAmount.toLocaleString('en-IN')})
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[11px]">Already Dispatched</span>
                      <span className="font-mono font-bold text-blue-700 block">
                        {alreadyDispatched} MT
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[11px]">Remaining Order</span>
                      <span className="font-mono font-bold text-amber-700 block">
                        {remainingOrder} MT
                      </span>
                    </div>
                  </div>

                  {/* Stock info banner */}
                  <div className="pt-2 border-t border-neutral-200/80 flex items-center justify-between text-xs">
                    <span className="text-neutral-600">Available Finished Goods Stock:</span>
                    <span className={`font-mono font-bold ${physicalStock > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {physicalStock.toFixed(1)} MT in Warehouse
                    </span>
                  </div>

                  {dispatchingOrder.packagingMaterial && (
                    <div className="pt-2 border-t border-neutral-200/80 flex items-center justify-between text-xs">
                      <span className="text-neutral-600">Packaging Material:</span>
                      <span className="font-semibold text-emerald-800">
                        📦 {dispatchingOrder.packagingMaterial} ({dispatchingOrder.packagingUnits ? `${Math.ceil((Number(dispatchQuantityInput || 0) * 1000) / (dispatchingOrder.packSizeKg || 40))} units required` : ''})
                      </span>
                    </div>
                  )}
                </div>

                {/* Editable Dispatch Quantity Field */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="dispatch-qty-input" className="block text-xs font-bold text-neutral-800">
                      Quantity to Dispatch Now (MT) <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setDispatchQuantityInput(String(maxDispatchable));
                        setDispatchError('');
                      }}
                      className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 underline cursor-pointer"
                    >
                      Set Max ({maxDispatchable} MT)
                    </button>
                  </div>

                  <div className="relative">
                    <input
                      id="dispatch-qty-input"
                      type="number"
                      step="any"
                      min="0.1"
                      max={remainingOrder}
                      placeholder="Enter MT to dispatch (e.g. 20)"
                      value={dispatchQuantityInput}
                      onChange={(e) => {
                        setDispatchQuantityInput(e.target.value);
                        setDispatchError('');
                      }}
                      className={`w-full px-3.5 py-2 text-sm bg-white border rounded-lg outline-none font-mono font-bold transition-all ${isExceedingRemaining || isExceedingStock
                          ? 'border-rose-500 text-rose-900 focus:border-rose-600 focus:ring-2 focus:ring-rose-500/20 bg-rose-50/20'
                          : 'border-neutral-300 text-neutral-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                        }`}
                    />
                    <span className="absolute right-3.5 top-2.5 text-xs text-neutral-400 font-bold">
                      MT
                    </span>
                  </div>

                  {/* Real-time Validation Errors */}
                  {isExceedingRemaining && (
                    <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <strong className="block font-semibold">Not acceptable: Quantity exceeds Remaining Order!</strong>
                        <span>You cannot dispatch more than the Remaining Order quantity ({remainingOrder} MT). You entered {enteredQty} MT.</span>
                      </div>
                    </div>
                  )}

                  {isExceedingStock && !isExceedingRemaining && (
                    <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <strong className="block font-semibold">Insufficient warehouse stock!</strong>
                        <span>Available finished goods stock is {physicalStock.toFixed(1)} MT. You cannot dispatch {enteredQty} MT.</span>
                      </div>
                    </div>
                  )}

                  {isInvalidOrZero && (
                    <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-center gap-1.5 font-medium">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>Please enter a quantity greater than 0 MT.</span>
                    </div>
                  )}

                  {/* Calculation breakdown (only if valid input) */}
                  {isValidDispatch && (
                    <div className="p-3 bg-emerald-50/60 border border-emerald-200/80 rounded-lg text-xs space-y-1">
                      <div className="flex justify-between text-emerald-950 font-medium">
                        <span>This Dispatch Value (inc. 5% GST):</span>
                        <span className="font-mono font-bold">₹{estValue.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-neutral-600">
                        <span>Remaining Order after Dispatch:</span>
                        <span className="font-mono font-semibold">{newRemaining} MT</span>
                      </div>
                    </div>
                  )}

                  {dispatchError && !isExceedingRemaining && !isExceedingStock && (
                    <p className="text-xs text-rose-600 flex items-center gap-1 font-medium mt-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{dispatchError}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-4 border-t border-neutral-200 bg-neutral-50/50 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setDispatchingOrder(null)}
                  className="px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-200/70 rounded-lg border border-neutral-300 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDispatch}
                  disabled={!isValidDispatch || isSubmittingDispatch}
                  className={`px-5 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 ${!isValidDispatch || isSubmittingDispatch
                      ? 'bg-neutral-200 text-neutral-400 cursor-not-allowed border border-neutral-300 shadow-none'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-xs'
                    }`}
                >
                  <Truck className="w-4 h-4" />
                  <span>Confirm &amp; Dispatch</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Create Lead Modal */}
      <LeadFormModal
        isOpen={isCreateLeadOpen}
        mode="create"
        products={products}
        onClose={() => setIsCreateLeadOpen(false)}
        onSubmit={async (leadData) => {
          await addLead(leadData);
        }}
      />

      {/* Edit Lead Modal */}
      <LeadFormModal
        isOpen={Boolean(editingLead)}
        mode="edit"
        initialLead={editingLead}
        products={products}
        onClose={() => setEditingLead(null)}
        onSubmit={async (leadData) => {
          if (!editingLead) return;
          await updateLead(editingLead.id, leadData);
        }}
      />

      {/* Lost Reason Transition Modal */}
      <LostReasonModal
        isOpen={Boolean(leadForLostReason)}
        lead={leadForLostReason}
        onClose={() => setLeadForLostReason(null)}
        onConfirm={handleConfirmLost}
      />

      {/* Delete Lead Confirm Modal */}
      <ConfirmModal
        isOpen={Boolean(deletingLeadId)}
        title="Delete Lead Record"
        message="Are you sure you want to delete this lead from the pipeline? This will remove the lead record from Firestore."
        confirmText="Delete Lead"
        isDangerous={true}
        isLoading={isSubmitting}
        onClose={() => setDeletingLeadId(null)}
        onConfirm={async () => {
          if (!deletingLeadId) return;
          const id = deletingLeadId;
          setDeletingLeadId(null);
          await deleteLead(id);
        }}
      />
    </div>
  );
};
