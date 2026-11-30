import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Check, AlertTriangle, PackageCheck } from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { LeadFormFields, LeadFormState, validateLeadForm } from '../crm/LeadFormFields';
import { useModalDismiss } from '../../hooks/useModalDismiss';
import { CustomSelect } from '../common/CustomSelect';

export const QuickAddModal: React.FC = () => {
  const navigate = useNavigate();
  const { 
    isQuickAddOpen, 
    setIsQuickAddOpen, 
    quickAddType, 
    setQuickAddType,
    customers,
    suppliers,
    products,
    rawMaterials,
    salesOrders,
    getCustomerCredit,
    addLead,
    addCustomer,
    addSalesOrder,
    addPurchaseOrder,
    addGRN,
    addExpense,
    setActiveModule
  } = useERP();

  const { contentRef, handleMouseDown, handleClick } = useModalDismiss(
    isQuickAddOpen,
    () => setIsQuickAddOpen(false)
  );

  const [activeType, setActiveType] = useState<string>(quickAddType || 'Sales Order');
  const [creditError, setCreditError] = useState<string | null>(null);

  // Form states
  const [soCustomer, setSoCustomer] = useState('');
  const [soOrderDate, setSoOrderDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [soProduct, setSoProduct] = useState('');
  const [soPackaging, setSoPackaging] = useState('');
  const [soPackagingId, setSoPackagingId] = useState('');
  const [soPackSizeKg, setSoPackSizeKg] = useState<number | ''>(40);
  const [soPackagingUnits, setSoPackagingUnits] = useState<number | ''>('');
  const [soQuantity, setSoQuantity] = useState<number | ''>('');
  const [soRate, setSoRate] = useState<number | ''>('');
  const [soAmountWithoutGst, setSoAmountWithoutGst] = useState<number | ''>('');
  const [useCgstSgst, setUseCgstSgst] = useState(true);
  const [cgstSgstRate, setCgstSgstRate] = useState<number>(2.5); // 2.5% each (5% total) or 9% each (18% total)
  const [useIgst, setUseIgst] = useState(false);
  const [igstRate, setIgstRate] = useState<number>(5); // 5% or 9% or 18%

  const selectedSoCustomer = customers.find(c => c.id === soCustomer) || null;
  const selectedSoProduct = products.find(p => p.id === soProduct) || null;

  const selectedPackagingItem = useMemo(() => {
    return rawMaterials.find(r => (soPackagingId && r.id === soPackagingId) || r.materialName === soPackaging) || null;
  }, [rawMaterials, soPackagingId, soPackaging]);

  // Packaging materials dropdown options strictly from active inventory
  const packagingOptions = useMemo(() => {
    const list: { value: string; label: string; sublabel?: string }[] = [
      { value: '', label: '-- Select Packaging Material (Optional) --' },
    ];
    const inventoryPkgs = rawMaterials.filter(r => r.category === 'Packaging');
    inventoryPkgs.forEach(p => {
      const cap = p.packCapacityKg || (p.strength && !isNaN(Number(p.strength)) ? Number(p.strength) : 40);
      list.push({
        value: p.id,
        label: p.materialName,
        sublabel: `Cap: ${cap} KG/${p.unit} · Stock: ${p.currentStock.toLocaleString('en-IN')} ${p.unit}`
      });
    });
    return list;
  }, [rawMaterials]);

  const handlePackagingChange = (val: string) => {
    const pkg = rawMaterials.find(r => r.id === val || r.materialName === val);
    if (pkg) {
      setSoPackaging(pkg.materialName);
      setSoPackagingId(pkg.id);
      const cap = pkg.packCapacityKg || (pkg.strength && !isNaN(Number(pkg.strength)) ? Number(pkg.strength) : 40);
      setSoPackSizeKg(cap);
      if (soQuantity && Number(soQuantity) > 0 && cap > 0) {
        setSoPackagingUnits(Math.ceil((Number(soQuantity) * 1000) / cap));
      }
    } else {
      setSoPackaging('');
      setSoPackagingId('');
      setSoPackagingUnits('');
    }
  };

  // Subtotal (without GST) - can be directly entered or computed from Quantity * Rate
  const soSubtotal = soAmountWithoutGst !== '' 
    ? Number(soAmountWithoutGst) 
    : (soQuantity !== '' && soRate !== '' ? Number(soQuantity) * Number(soRate) : 0);

  // Dynamic GST calculations
  const cgstAmount = useCgstSgst ? soSubtotal * (cgstSgstRate / 100) : 0;
  const sgstAmount = useCgstSgst ? soSubtotal * (cgstSgstRate / 100) : 0;
  const igstAmount = useIgst ? soSubtotal * (igstRate / 100) : 0;

  const totalGstAmount = (useCgstSgst ? (cgstAmount + sgstAmount) : 0) + (useIgst ? igstAmount : 0);
  const totalTaxPercent = (useCgstSgst ? cgstSgstRate * 2 : 0) + (useIgst ? igstRate : 0);
  const estOrderTotal = soSubtotal + totalGstAmount;

  const currentCredit = useMemo(() => {
    return selectedSoCustomer ? getCustomerCredit(selectedSoCustomer) : { creditLimit: 0, usedCredit: 0, availableCredit: 0, orderCount: 0 };
  }, [selectedSoCustomer, salesOrders, getCustomerCredit]);

  const isCreditExceeded = selectedSoCustomer ? (Number(selectedSoCustomer?.creditLimit) || 0) > 0 && estOrderTotal > currentCredit.availableCredit : false;

  // Clear credit error on input change or modal toggle
  useEffect(() => {
    setCreditError(null);
  }, [soCustomer, soProduct, soPackaging, soQuantity, soRate, soAmountWithoutGst, useCgstSgst, cgstSgstRate, useIgst, igstRate, isQuickAddOpen]);

  const [poSupplier, setPoSupplier] = useState('');
  const [poOrderDate, setPoOrderDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [poMaterial, setPoMaterial] = useState('');
  const [poQuantity, setPoQuantity] = useState<number | ''>('');
  const [poRate, setPoRate] = useState<number | ''>('');
  const [poAmountWithoutGst, setPoAmountWithoutGst] = useState<number | ''>('');
  const [poUseCgstSgst, setPoUseCgstSgst] = useState(true);
  const [poCgstSgstRate, setPoCgstSgstRate] = useState<number>(2.5); // 2.5% each (5% total) or 9% each (18% total)
  const [poUseIgst, setPoUseIgst] = useState(false);
  const [poIgstRate, setPoIgstRate] = useState<number>(5); // 5% or 9% or 18%

  // Purchase Order Subtotal and GST calculations
  const poSubtotal = poAmountWithoutGst !== '' 
    ? Number(poAmountWithoutGst) 
    : (poQuantity !== '' && poRate !== '' ? Number(poQuantity) * Number(poRate) : 0);

  const poCgstAmount = poUseCgstSgst ? poSubtotal * (poCgstSgstRate / 100) : 0;
  const poSgstAmount = poUseCgstSgst ? poSubtotal * (poCgstSgstRate / 100) : 0;
  const poIgstAmount = poUseIgst ? poSubtotal * (poIgstRate / 100) : 0;

  const poTotalGstAmount = (poUseCgstSgst ? (poCgstAmount + poSgstAmount) : 0) + (poUseIgst ? poIgstAmount : 0);
  const poTotalTaxPercent = (poUseCgstSgst ? poCgstSgstRate * 2 : 0) + (poUseIgst ? poIgstRate : 0);
  const estPoTotal = poSubtotal + poTotalGstAmount;

  const [expCategory, setExpCategory] = useState<any>('');
  const [expAmount, setExpAmount] = useState<number | ''>('');
  const [expVendor, setExpVendor] = useState('');
  const [expDesc, setExpDesc] = useState('');
  const [expPaidFrom, setExpPaidFrom] = useState('');

  const getInitialLeadState = (): LeadFormState => ({
    leadName: '',
    company: '',
    contactPerson: '',
    mobile: '',
    email: '',
    address: '',
    location: '',
    productInterested: '',
    expectedQuantityMT: '',
    estimatedValue: '',
    followUpDate: '',
    followUpTime: '',
    salesperson: '',
    leadSource: '',
    status: 'New',
    notes: '',
    lostReason: ''
  });

  const [leadFormData, setLeadFormData] = useState<LeadFormState>(getInitialLeadState);
  const [leadErrors, setLeadErrors] = useState<Record<string, string>>({});

  const [custName, setCustName] = useState('');
  const [custCompany, setCustCompany] = useState('');
  const [custMobile, setCustMobile] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custCity, setCustCity] = useState('');
  const [custGstin, setCustGstin] = useState('');
  const [custBillingAddress, setCustBillingAddress] = useState('');
  const [custShippingAddress, setCustShippingAddress] = useState('');
  const [custState, setCustState] = useState('');
  const [custType, setCustType] = useState<any>('Dealer');
  const [custSalesperson, setCustSalesperson] = useState('');
  const [custCreditLimit, setCustCreditLimit] = useState<number | ''>('');
  const [custPaymentTerms, setCustPaymentTerms] = useState('Net 30 Days');

  const resetFormState = () => {
    setSoCustomer('');
    setSoOrderDate(new Date().toISOString().split('T')[0]);
    setSoProduct('');
    setSoPackaging('');
    setSoPackagingId('');
    setSoPackSizeKg(40);
    setSoPackagingUnits('');
    setSoQuantity('');
    setSoRate('');
    setSoAmountWithoutGst('');
    setUseCgstSgst(true);
    setCgstSgstRate(2.5);
    setUseIgst(false);
    setIgstRate(5);
    setPoSupplier('');
    setPoOrderDate(new Date().toISOString().split('T')[0]);
    setPoMaterial('');
    setPoQuantity('');
    setPoRate('');
    setPoAmountWithoutGst('');
    setPoUseCgstSgst(true);
    setPoCgstSgstRate(2.5);
    setPoUseIgst(false);
    setPoIgstRate(5);
    setExpCategory('');
    setExpAmount('');
    setExpVendor('');
    setExpDesc('');
    setExpPaidFrom('');
    setLeadFormData(getInitialLeadState());
    setLeadErrors({});
    setCustName('');
    setCustCompany('');
    setCustMobile('');
    setCustEmail('');
    setCustCity('');
    setCustGstin('');
    setCustBillingAddress('');
    setCustShippingAddress('');
    setCustState('');
    setCustType('Dealer');
    setCustSalesperson('');
    setCustCreditLimit('');
    setCustPaymentTerms('Net 30 Days');
    setCreditError(null);
  };

  // Reset all forms when modal opens or quickAddType changes
  useEffect(() => {
    if (isQuickAddOpen) {
      resetFormState();
    }
  }, [isQuickAddOpen]);

  useEffect(() => {
    if (quickAddType) {
      setActiveType(quickAddType);
    }
  }, [quickAddType]);

  if (!isQuickAddOpen) return null;

  const currentType = quickAddType || activeType;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreditError(null);

    try {
      if (currentType === 'Sales Order') {
        const cust = selectedSoCustomer;
        const prod = selectedSoProduct;
        if (!cust) {
          setCreditError('Please select a customer for the sales order.');
          return;
        }
        if (!prod) {
          setCreditError('Please select a finished product for the sales order.');
          return;
        }
        if (!soQuantity || Number(soQuantity) <= 0) {
          setCreditError('Please enter a valid quantity.');
          return;
        }
        const total = estOrderTotal;

        if (Number(cust.creditLimit) > 0 && total > currentCredit.availableCredit) {
          const errMsg = `Order Rejected: Credit limit exceeded for ${cust.customerName}. Available credit limit is ₹${currentCredit.availableCredit.toLocaleString('en-IN')}, but order amount is ₹${total.toLocaleString('en-IN')}. (Total Credit Limit: ₹${currentCredit.creditLimit.toLocaleString('en-IN')}, Already Utilized: ₹${currentCredit.usedCredit.toLocaleString('en-IN')}).`;
          setCreditError(errMsg);
          return;
        }

        const savedOrder = await addSalesOrder({
          customerId: cust.id,
          customerName: cust.customerName,
          orderDate: soOrderDate || new Date().toISOString().split('T')[0],
          deliveryDate: soOrderDate ? new Date(new Date(soOrderDate).getTime() + 5 * 86400000).toISOString().split('T')[0] : new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0],
          productId: prod.id,
          productName: prod.productName,
          packagingMaterial: soPackaging || undefined,
          packagingMaterialId: soPackagingId || undefined,
          packSizeKg: soPackSizeKg ? Number(soPackSizeKg) : undefined,
          packagingUnits: soPackagingUnits ? Number(soPackagingUnits) : undefined,
          packagingDeducted: false,
          hsnCode: prod.hsnCode,
          quantityMT: Number(soQuantity),
          ratePerMT: Number(soRate || (soQuantity && soSubtotal ? Math.round((Number(soSubtotal) / Number(soQuantity)) * 100) / 100 : (prod.sellingPricePerMT || 0))),
          discountPercent: 0,
          taxPercent: totalTaxPercent,
          totalAmount: total,
          paymentTerms: cust.paymentTerms,
          shippingAddress: cust.shippingAddress,
          status: 'Confirmed',
          notes: soPackaging ? `Packaging: ${soPackaging} (${soPackagingUnits || 0} units @ ${soPackSizeKg || 40}kg)` : 'Entered via Quick Add'
        });

        resetFormState();
        setIsQuickAddOpen(false);

        setActiveModule('CRM & Sales');
        navigate('/sales?tab=analytics');
        return;
      } else if (currentType === 'Purchase Order') {
        const supp = suppliers.find(s => s.id === poSupplier);
        const mat = rawMaterials.find(m => m.id === poMaterial);
        if (!supp) {
          alert('Please select a supplier for the purchase order.');
          return;
        }
        if (!mat) {
          alert('Please select a raw material.');
          return;
        }
        if (!poQuantity || Number(poQuantity) <= 0) {
          alert('Please enter a valid quantity.');
          return;
        }
        const unitRate = Number(
          poRate !== '' 
            ? poRate 
            : (poQuantity && poSubtotal 
                ? Math.round((Number(poSubtotal) / Number(poQuantity)) * 100) / 100 
                : (mat.averageCost || 0))
        );
        const finalTotal = estPoTotal > 0 ? estPoTotal : (Number(poQuantity) * unitRate * (1 + poTotalTaxPercent / 100));

        await addPurchaseOrder({
          supplierId: supp.id,
          supplierName: supp.supplierName,
          orderDate: poOrderDate || new Date().toISOString().split('T')[0],
          expectedDelivery: poOrderDate 
            ? new Date(new Date(poOrderDate).getTime() + 6 * 86400000).toISOString().split('T')[0] 
            : new Date(Date.now() + 6 * 86400000).toISOString().split('T')[0],
          materialId: mat.id,
          materialName: mat.materialName,
          quantity: Number(poQuantity),
          unit: mat.unit,
          rate: unitRate,
          taxPercent: poTotalTaxPercent,
          freightCost: 0,
          totalAmount: finalTotal,
          paymentTerms: supp.paymentTerms,
          notes: `Entered via Quick Add${poTotalTaxPercent > 0 ? ` (GST: ${poTotalTaxPercent}%)` : ''}`
        });

        resetFormState();
        setIsQuickAddOpen(false);

        setActiveModule('Purchase');
        navigate('/purchase');
        return;
      } else if (currentType === 'Expense') {
        if (!expCategory) {
          alert('Please select an expense category.');
          return;
        }
        if (!expAmount || Number(expAmount) <= 0) {
          alert('Please enter an expense amount.');
          return;
        }
        await addExpense({
          category: expCategory,
          date: new Date().toISOString().split('T')[0],
          amount: Number(expAmount || 0),
          paidFromAccount: expPaidFrom || 'SBI Industrial Current A/c',
          vendorName: expVendor,
          description: expDesc,
          invoiceOrVoucherNo: `VCH-${Math.floor(1000 + Math.random() * 9000)}`
        });
      } else if (currentType === 'Lead') {
        const errs = validateLeadForm(leadFormData);
        if (Object.keys(errs).length > 0) {
          setLeadErrors(errs);
          return;
        }

        await addLead({
          leadName: leadFormData.leadName.trim(),
          company: leadFormData.company.trim(),
          contactPerson: leadFormData.contactPerson.trim() || leadFormData.leadName.trim(),
          mobile: leadFormData.mobile.trim(),
          email: leadFormData.email.trim(),
          address: leadFormData.address.trim() || leadFormData.location.trim(),
          location: leadFormData.location.trim() || leadFormData.address.trim(),
          productInterested: leadFormData.productInterested.trim(),
          expectedQuantityMT: Number(leadFormData.expectedQuantityMT || 0),
          estimatedValue: Number(leadFormData.estimatedValue || 0),
          leadSource: leadFormData.leadSource || 'Direct Enquiry',
          followUpDate: leadFormData.followUpDate,
          followUpTime: leadFormData.followUpTime,
          salesperson: leadFormData.salesperson || 'Sales Executive',
          status: leadFormData.status || 'New',
          notes: leadFormData.notes,
          lostReason: leadFormData.lostReason
        });
      } else if (currentType === 'Customer') {
        if (!custName.trim()) {
          alert('Please enter a customer name.');
          return;
        }
        const fullBilling = custBillingAddress || (custCity ? `${custCity}, ${custState}` : '');
        const fullShipping = custShippingAddress || fullBilling;
        await addCustomer({
          customerName: custName,
          companyName: custCompany || custName,
          contactPerson: custName,
          mobile: custMobile,
          email: custEmail,
          billingAddress: fullBilling,
          shippingAddress: fullShipping,
          gstin: custGstin,
          state: custState || 'Gujarat',
          creditLimit: Number(custCreditLimit || 1000000),
          paymentTerms: custPaymentTerms || 'Net 30 Days',
          customerType: custType || 'Dealer',
          assignedSalesperson: custSalesperson || 'Sales Executive'
        });
      }

      resetFormState();
      setIsQuickAddOpen(false);
    } catch (err) {
      console.error("Quick add error:", err);
      // Keep state so user can retry
    }
  };

  const actionTypes = [
    'Sales Order',
    'Purchase Order',
    'Expense',
    'Lead',
    'Customer'
  ];

  return (
    <div
      onMouseDown={handleMouseDown}
      onClick={handleClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150"
    >
      <div
        ref={contentRef}
        className={`bg-white rounded-xl shadow-2xl border border-neutral-200 w-full overflow-hidden flex flex-col max-h-[90vh] ${
          currentType === 'Lead' ? 'max-w-2xl' : 'max-w-xl'
        }`}
      >
        {/* Header */}
        <div className="p-4 border-b border-neutral-200 flex items-center justify-between bg-neutral-50">
          <div className="font-bold text-sm text-neutral-900 flex items-center gap-2">
            <span>Quick Create:</span>
            <span className="text-emerald-700 font-semibold">{currentType}</span>
          </div>
          <button 
            onClick={() => setIsQuickAddOpen(false)}
            className="p-1 text-neutral-400 hover:text-neutral-600 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab pills */}
        {!quickAddType && (
          <div className="px-4 py-2 border-b border-neutral-100 flex items-center gap-1.5 overflow-x-auto bg-neutral-50/50">
            {actionTypes.map(t => (
              <button
                key={t}
                onClick={() => {
                  setActiveType(t);
                  resetFormState();
                }}
                className={`px-3 py-1 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  activeType === t 
                    ? 'bg-neutral-900 text-white font-medium' 
                    : 'bg-white border border-neutral-200 text-neutral-600 hover:bg-neutral-100'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs overflow-y-auto max-h-[calc(90vh-130px)]">
          {creditError && (
            <div className="p-3 bg-rose-50 border-2 border-rose-400 rounded-lg text-rose-900 text-xs flex items-start justify-between gap-2 shadow-xs animate-in fade-in">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold text-rose-800">🚫 ORDER REJECTED: CREDIT LIMIT EXCEEDED</div>
                  <div className="text-[11px] leading-relaxed text-rose-950 font-medium">{creditError}</div>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setCreditError(null)} 
                className="text-rose-500 hover:text-rose-700 p-0.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {currentType === 'Sales Order' && (
            <>
              <div>
                <label className="block text-neutral-700 font-medium mb-1">
                  Select Customer <span className="text-red-500 font-bold">*</span>
                </label>
                <CustomSelect
                  value={soCustomer}
                  onChange={setSoCustomer}
                  placeholder="Select Customer"
                  options={[...customers]
                    .sort((a, b) => a.customerName.localeCompare(b.customerName, undefined, { sensitivity: 'base' }))
                    .map(c => ({ value: c.id, label: `${c.customerName}${c.state ? ` (${c.state})` : ''}` }))}
                />
              </div>

              {/* Customer Credit Limit Live Badge / Warning */}
              {selectedSoCustomer && Number(selectedSoCustomer.creditLimit) > 0 && (
                <div className={`p-3 rounded-lg border text-xs transition-colors ${
                  isCreditExceeded ? 'bg-rose-50 border-rose-300' : 'bg-neutral-50 border-neutral-200'
                }`}>
                  <div className="flex items-center justify-between font-medium">
                    <span className="text-neutral-700">Credit Limit Status:</span>
                    <span className={`font-mono font-bold ${isCreditExceeded ? 'text-rose-700' : 'text-emerald-700'}`}>
                      Available: ₹{currentCredit.availableCredit.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-neutral-500 mt-1">
                    <span>Total Limit: ₹{currentCredit.creditLimit.toLocaleString('en-IN')}</span>
                    <span>Utilized: ₹{currentCredit.usedCredit.toLocaleString('en-IN')} ({currentCredit.orderCount} active orders)</span>
                  </div>

                  {isCreditExceeded ? (
                    <div className="mt-2 p-2 bg-rose-100 border border-rose-300 rounded text-rose-900 font-semibold text-[11px] flex items-start gap-1.5 animate-in fade-in">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        ⛔ <strong>ORDER WILL BE REJECTED:</strong> This order (₹{estOrderTotal.toLocaleString('en-IN')}) exceeds available credit (₹{currentCredit.availableCredit.toLocaleString('en-IN')}) by ₹{(estOrderTotal - currentCredit.availableCredit).toLocaleString('en-IN')}.
                      </div>
                    </div>
                  ) : (
                    <div className="mt-1.5 text-[11px] text-emerald-700 font-medium flex items-center justify-between border-t border-neutral-200/60 pt-1">
                      <span>Remaining after this order:</span>
                      <span className="font-mono font-bold">₹{Math.max(0, currentCredit.availableCredit - estOrderTotal).toLocaleString('en-IN')}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Order Date */}
              <div>
                <label className="block text-neutral-700 font-medium mb-1">
                  Order Date <span className="text-red-500 font-bold">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={soOrderDate}
                  onChange={(e) => setSoOrderDate(e.target.value)}
                  className="w-full border border-neutral-300 rounded p-2 text-xs font-mono bg-white outline-none focus:border-neutral-900"
                />
              </div>

              <div>
                <label className="block text-neutral-700 font-medium mb-1">
                  Finished Product <span className="text-red-500 font-bold">*</span>
                </label>
                <CustomSelect
                  value={soProduct}
                  onChange={(val) => {
                    setSoProduct(val);
                    const prod = products.find(p => p.id === val);
                    if (prod) {
                      const defaultRate = prod.sellingPricePerMT || '';
                      setSoRate(defaultRate);
                      if (soQuantity && Number(soQuantity) > 0 && defaultRate) {
                        setSoAmountWithoutGst(Number(soQuantity) * Number(defaultRate));
                      }
                    }
                  }}
                  placeholder="Select Finished Product"
                  options={products.map(p => ({ value: p.id, label: p.productName }))}
                />
              </div>

              {/* Packaging Material Dropdown */}
              <div>
                <label className="block text-neutral-700 font-medium mb-1">
                  Packaging Material <span className="text-neutral-400 text-xs font-normal">(Optional)</span>
                </label>
                <CustomSelect
                  value={soPackagingId}
                  onChange={handlePackagingChange}
                  placeholder="-- Select Packaging Material (Optional) --"
                  options={packagingOptions}
                  searchable
                />
              </div>

              {soPackaging && (
                <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-lg space-y-2 animate-in fade-in">
                  <div className="flex items-center justify-between text-xs font-semibold text-emerald-950">
                    <span className="flex items-center gap-1.5">
                      <PackageCheck className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Packaging Requirement ({soPackaging})</span>
                    </span>
                    {selectedPackagingItem && (
                      <span className={`text-[11px] font-mono font-medium ${
                        (Number(soPackagingUnits) || 0) > selectedPackagingItem.currentStock 
                          ? 'text-rose-700 bg-rose-100 px-2 py-0.5 rounded border border-rose-200' 
                          : 'text-emerald-800'
                      }`}>
                        Available Stock: {selectedPackagingItem.currentStock.toLocaleString('en-IN')} {selectedPackagingItem.unit}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-neutral-700 mb-1">
                        Pack Size (KG per {selectedPackagingItem?.unit || 'Unit'})
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={soPackSizeKg}
                        onChange={(e) => {
                          const val = e.target.value === '' ? '' : Number(e.target.value);
                          setSoPackSizeKg(val);
                          if (val !== '' && Number(val) > 0 && soQuantity && Number(soQuantity) > 0) {
                            setSoPackagingUnits(Math.ceil((Number(soQuantity) * 1000) / Number(val)));
                          }
                        }}
                        onWheel={(e) => e.currentTarget.blur()}
                        placeholder="e.g. 40"
                        className="w-full p-2 bg-white border border-neutral-300 rounded text-xs outline-none focus:border-neutral-900 font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-neutral-700 mb-1">
                        Packaging Units Required
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={soPackagingUnits}
                        onChange={(e) => setSoPackagingUnits(e.target.value === '' ? '' : Number(e.target.value))}
                        onWheel={(e) => e.currentTarget.blur()}
                        placeholder="e.g. 375"
                        className="w-full p-2 bg-white border border-neutral-300 rounded text-xs outline-none focus:border-neutral-900 font-mono font-bold text-emerald-900"
                      />
                    </div>
                  </div>

                  {soQuantity && Number(soQuantity) > 0 && soPackSizeKg && Number(soPackSizeKg) > 0 && (
                    <div className="text-[11px] text-emerald-800 flex items-center justify-between border-t border-emerald-200/60 pt-1.5 font-mono">
                      <span>Formula: ({Number(soQuantity)} MT × 1000) ÷ {Number(soPackSizeKg)} KG =</span>
                      <span className="font-bold">{Math.ceil((Number(soQuantity) * 1000) / Number(soPackSizeKg))} {selectedPackagingItem?.unit || 'Units'} required</span>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">HSN Code</label>
                  <input
                    type="text"
                    value={selectedSoProduct?.hsnCode || ''}
                    readOnly
                    disabled
                    placeholder="Auto-fetched HSN"
                    className="w-full border border-neutral-200 rounded p-2 bg-neutral-100 text-neutral-600 font-mono cursor-not-allowed select-none"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Quantity <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={soQuantity}
                    onChange={(e) => {
                      const val = e.target.value === '' ? '' : Number(e.target.value);
                      setSoQuantity(val);
                      if (val !== '' && soRate !== '') {
                        setSoAmountWithoutGst(Number(val) * Number(soRate));
                      } else if (val !== '' && soAmountWithoutGst !== '') {
                        setSoRate(Math.round((Number(soAmountWithoutGst) / Number(val)) * 100) / 100);
                      }
                      const cap = Number(soPackSizeKg) || 40;
                      if (val !== '' && Number(val) > 0 && soPackaging && cap > 0) {
                        setSoPackagingUnits(Math.ceil((Number(val) * 1000) / cap));
                      } else if (val === '') {
                        setSoPackagingUnits('');
                      }
                    }}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="e.g. 25"
                    className="w-full border border-neutral-300 rounded p-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Selling Rate (₹) <span className="text-neutral-400 text-xs font-normal">(Optional)</span>
                  </label>
                  <input
                    type="number"
                    value={soRate}
                    onChange={(e) => {
                      const val = e.target.value === '' ? '' : Number(e.target.value);
                      setSoRate(val);
                      if (val !== '' && soQuantity !== '') {
                        setSoAmountWithoutGst(Number(soQuantity) * Number(val));
                      }
                    }}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="e.g. 6200"
                    className="w-full border border-neutral-300 rounded p-2"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Total Amount (₹) <span className="text-[11px] text-neutral-500 font-normal">(Without GST)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={soAmountWithoutGst}
                    onChange={(e) => {
                      const val = e.target.value === '' ? '' : Number(e.target.value);
                      setSoAmountWithoutGst(val);
                      if (val !== '' && soQuantity && Number(soQuantity) > 0) {
                        setSoRate(Math.round((Number(val) / Number(soQuantity)) * 100) / 100);
                      }
                    }}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="e.g. 155000"
                    className="w-full border border-neutral-300 rounded p-2 font-mono font-bold text-neutral-900 bg-white"
                  />
                </div>
              </div>

              {/* GST Type & Rate Selection (Multiple Select: CGST/SGST, IGST, or both) */}
              <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-800">
                    GST Selection
                  </span>
                  <span className="text-[11px] font-mono font-semibold text-emerald-700">
                    GST: ₹{totalGstAmount.toLocaleString('en-IN')} ({totalTaxPercent}%)
                  </span>
                </div>

                {/* Multiple select checkboxes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* CGST / SGST Option Card */}
                  <div className={`p-2.5 rounded-md border transition-all ${
                    useCgstSgst 
                      ? 'bg-white border-emerald-400 shadow-2xs ring-1 ring-emerald-200' 
                      : 'bg-neutral-50 border-neutral-200 opacity-80'
                  }`}>
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={useCgstSgst}
                        onChange={(e) => setUseCgstSgst(e.target.checked)}
                        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-neutral-300 cursor-pointer accent-emerald-600"
                      />
                      <span className="font-semibold text-xs text-neutral-900">
                        CGST / SGST
                      </span>
                    </label>

                    {useCgstSgst && (
                      <div className="mt-2 pl-6 space-y-1.5 animate-in fade-in duration-150">
                        <div className="text-[11px] text-neutral-600 font-medium">Select Rate:</div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setCgstSgstRate(2.5)}
                            className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer transition-colors ${
                              cgstSgstRate === 2.5
                                ? 'bg-emerald-700 text-white shadow-xs'
                                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 border border-neutral-200'
                            }`}
                          >
                            2.5% (5% Total)
                          </button>
                          <button
                            type="button"
                            onClick={() => setCgstSgstRate(9)}
                            className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer transition-colors ${
                              cgstSgstRate === 9
                                ? 'bg-emerald-700 text-white shadow-xs'
                                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 border border-neutral-200'
                            }`}
                          >
                            9% (18% Total)
                          </button>
                        </div>
                        <div className="text-[10px] text-neutral-500 font-mono pt-1">
                          CGST ({cgstSgstRate}%): ₹{cgstAmount.toLocaleString('en-IN')} + SGST ({cgstSgstRate}%): ₹{sgstAmount.toLocaleString('en-IN')}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* IGST Option Card */}
                  <div className={`p-2.5 rounded-md border transition-all ${
                    useIgst 
                      ? 'bg-white border-emerald-400 shadow-2xs ring-1 ring-emerald-200' 
                      : 'bg-neutral-50 border-neutral-200 opacity-80'
                  }`}>
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={useIgst}
                        onChange={(e) => setUseIgst(e.target.checked)}
                        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-neutral-300 cursor-pointer accent-emerald-600"
                      />
                      <span className="font-semibold text-xs text-neutral-900">
                        IGST
                      </span>
                    </label>

                    {useIgst && (
                      <div className="mt-2 pl-6 space-y-1.5 animate-in fade-in duration-150">
                        <div className="text-[11px] text-neutral-600 font-medium">Select Rate:</div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setIgstRate(5)}
                            className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer transition-colors ${
                              igstRate === 5
                                ? 'bg-emerald-700 text-white shadow-xs'
                                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 border border-neutral-200'
                            }`}
                          >
                            5%
                          </button>
                          <button
                            type="button"
                            onClick={() => setIgstRate(9)}
                            className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer transition-colors ${
                              igstRate === 9
                                ? 'bg-emerald-700 text-white shadow-xs'
                                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 border border-neutral-200'
                            }`}
                          >
                            9%
                          </button>
                          <button
                            type="button"
                            onClick={() => setIgstRate(18)}
                            className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer transition-colors ${
                              igstRate === 18
                                ? 'bg-emerald-700 text-white shadow-xs'
                                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 border border-neutral-200'
                            }`}
                          >
                            18%
                          </button>
                        </div>
                        <div className="text-[10px] text-neutral-500 font-mono pt-1">
                          IGST ({igstRate}%): ₹{igstAmount.toLocaleString('en-IN')}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Live Order Summary Footer */}
                <div className="pt-2 border-t border-neutral-200/80 flex items-center justify-between text-xs">
                  <div className="text-neutral-600 text-[11px]">
                    <span>Without GST: </span>
                    <span className="font-mono font-semibold text-neutral-800">₹{soSubtotal.toLocaleString('en-IN')}</span>
                    {totalGstAmount > 0 && (
                      <span className="text-emerald-700 font-mono font-medium"> + GST: ₹{totalGstAmount.toLocaleString('en-IN')}</span>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] text-neutral-500">Est. Total with GST: </span>
                    <span className="font-bold text-sm text-neutral-900 font-mono">
                      ₹{estOrderTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}

          {currentType === 'Purchase Order' && (
            <>
              <div>
                <label className="block text-neutral-700 font-medium mb-1">
                  Select Supplier <span className="text-red-500 font-bold">*</span>
                </label>
                <CustomSelect
                  value={poSupplier}
                  onChange={setPoSupplier}
                  placeholder="Select Supplier"
                  options={suppliers.map(s => ({ value: s.id, label: `${s.supplierName} (${s.address.split(',')[1] || 'Mine'})` }))}
                />
              </div>

              {/* Purchase Date */}
              <div>
                <label className="block text-neutral-700 font-medium mb-1">
                  Purchase Date <span className="text-red-500 font-bold">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={poOrderDate}
                  onChange={(e) => setPoOrderDate(e.target.value)}
                  className="w-full border border-neutral-300 rounded p-2 text-xs font-mono bg-white outline-none focus:border-neutral-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Raw Material <span className="text-red-500 font-bold">*</span>
                  </label>
                  <CustomSelect
                    value={poMaterial}
                    onChange={(val) => {
                      setPoMaterial(val);
                      const m = rawMaterials.find(rm => rm.id === val);
                      if (m) {
                        const defaultRate = m.averageCost || '';
                        setPoRate(defaultRate);
                        if (poQuantity && Number(poQuantity) > 0 && defaultRate) {
                          setPoAmountWithoutGst(Number(poQuantity) * Number(defaultRate));
                        }
                      }
                    }}
                    placeholder="Select Raw Material"
                    options={rawMaterials.map(m => ({ value: m.id, label: `${m.materialName} (${m.unit})` }))}
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Quantity <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={poQuantity}
                    onChange={(e) => {
                      const val = e.target.value === '' ? '' : Number(e.target.value);
                      setPoQuantity(val);
                      if (val !== '' && poRate !== '') {
                        setPoAmountWithoutGst(Number(val) * Number(poRate));
                      } else if (val !== '' && poAmountWithoutGst !== '') {
                        setPoRate(Math.round((Number(poAmountWithoutGst) / Number(val)) * 100) / 100);
                      }
                    }}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="e.g. 40"
                    className="w-full border border-neutral-300 rounded p-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Purchase Rate (₹) <span className="text-neutral-400 text-xs font-normal">(Optional)</span>
                  </label>
                  <input
                    type="number"
                    value={poRate}
                    onChange={(e) => {
                      const val = e.target.value === '' ? '' : Number(e.target.value);
                      setPoRate(val);
                      if (val !== '' && poQuantity !== '') {
                        setPoAmountWithoutGst(Number(poQuantity) * Number(val));
                      }
                    }}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="e.g. 2200"
                    className="w-full border border-neutral-300 rounded p-2"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Total Amount (₹) <span className="text-[11px] text-neutral-500 font-normal">(Without GST)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={poAmountWithoutGst}
                    onChange={(e) => {
                      const val = e.target.value === '' ? '' : Number(e.target.value);
                      setPoAmountWithoutGst(val);
                      if (val !== '' && poQuantity && Number(poQuantity) > 0) {
                        setPoRate(Math.round((Number(val) / Number(poQuantity)) * 100) / 100);
                      }
                    }}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="e.g. 88000"
                    className="w-full border border-neutral-300 rounded p-2 font-mono font-bold text-neutral-900 bg-white"
                  />
                </div>
              </div>

              {/* GST Type & Rate Selection (Multiple Select: CGST/SGST, IGST, or both) */}
              <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-800">
                    GST Selection
                  </span>
                  <span className="text-[11px] font-mono font-semibold text-emerald-700">
                    GST: ₹{poTotalGstAmount.toLocaleString('en-IN')} ({poTotalTaxPercent}%)
                  </span>
                </div>

                {/* Multiple select checkboxes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* CGST / SGST Option Card */}
                  <div className={`p-2.5 rounded-md border transition-all ${
                    poUseCgstSgst 
                      ? 'bg-white border-emerald-400 shadow-2xs ring-1 ring-emerald-200' 
                      : 'bg-neutral-50 border-neutral-200 opacity-80'
                  }`}>
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={poUseCgstSgst}
                        onChange={(e) => setPoUseCgstSgst(e.target.checked)}
                        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-neutral-300 cursor-pointer accent-emerald-600"
                      />
                      <span className="font-semibold text-xs text-neutral-900">
                        CGST / SGST
                      </span>
                    </label>

                    {poUseCgstSgst && (
                      <div className="mt-2 pl-6 space-y-1.5 animate-in fade-in duration-150">
                        <div className="text-[11px] text-neutral-600 font-medium">Select Rate:</div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPoCgstSgstRate(2.5)}
                            className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer transition-colors ${
                              poCgstSgstRate === 2.5
                                ? 'bg-emerald-700 text-white shadow-xs'
                                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 border border-neutral-200'
                            }`}
                          >
                            2.5% (5% Total)
                          </button>
                          <button
                            type="button"
                            onClick={() => setPoCgstSgstRate(9)}
                            className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer transition-colors ${
                              poCgstSgstRate === 9
                                ? 'bg-emerald-700 text-white shadow-xs'
                                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 border border-neutral-200'
                            }`}
                          >
                            9% (18% Total)
                          </button>
                        </div>
                        <div className="text-[10px] text-neutral-500 font-mono pt-1">
                          CGST ({poCgstSgstRate}%): ₹{poCgstAmount.toLocaleString('en-IN')} + SGST ({poCgstSgstRate}%): ₹{poSgstAmount.toLocaleString('en-IN')}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* IGST Option Card */}
                  <div className={`p-2.5 rounded-md border transition-all ${
                    poUseIgst 
                      ? 'bg-white border-emerald-400 shadow-2xs ring-1 ring-emerald-200' 
                      : 'bg-neutral-50 border-neutral-200 opacity-80'
                  }`}>
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={poUseIgst}
                        onChange={(e) => setPoUseIgst(e.target.checked)}
                        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-neutral-300 cursor-pointer accent-emerald-600"
                      />
                      <span className="font-semibold text-xs text-neutral-900">
                        IGST
                      </span>
                    </label>

                    {poUseIgst && (
                      <div className="mt-2 pl-6 space-y-1.5 animate-in fade-in duration-150">
                        <div className="text-[11px] text-neutral-600 font-medium">Select Rate:</div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPoIgstRate(5)}
                            className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer transition-colors ${
                              poIgstRate === 5
                                ? 'bg-emerald-700 text-white shadow-xs'
                                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 border border-neutral-200'
                            }`}
                          >
                            5%
                          </button>
                          <button
                            type="button"
                            onClick={() => setPoIgstRate(9)}
                            className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer transition-colors ${
                              poIgstRate === 9
                                ? 'bg-emerald-700 text-white shadow-xs'
                                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 border border-neutral-200'
                            }`}
                          >
                            9%
                          </button>
                          <button
                            type="button"
                            onClick={() => setPoIgstRate(18)}
                            className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer transition-colors ${
                              poIgstRate === 18
                                ? 'bg-emerald-700 text-white shadow-xs'
                                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 border border-neutral-200'
                            }`}
                          >
                            18%
                          </button>
                        </div>
                        <div className="text-[10px] text-neutral-500 font-mono pt-1">
                          IGST ({poIgstRate}%): ₹{poIgstAmount.toLocaleString('en-IN')}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Live Order Summary Footer */}
                <div className="pt-2 border-t border-neutral-200/80 flex items-center justify-between text-xs">
                  <div className="text-neutral-600 text-[11px]">
                    <span>Without GST: </span>
                    <span className="font-mono font-semibold text-neutral-800">₹{poSubtotal.toLocaleString('en-IN')}</span>
                    {poTotalGstAmount > 0 && (
                      <span className="text-emerald-700 font-mono font-medium"> + GST: ₹{poTotalGstAmount.toLocaleString('en-IN')}</span>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] text-neutral-500">Est. Total with GST: </span>
                    <span className="font-bold text-sm text-neutral-900 font-mono">
                      ₹{estPoTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}

          {currentType === 'Expense' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Expense Category <span className="text-red-500 font-bold">*</span>
                  </label>
                  <CustomSelect
                    value={expCategory}
                    onChange={setExpCategory}
                    placeholder="Select Expense Category"
                    options={[
                      'Electricity & Power',
                      'Fuel & Diesel (DG/Boiler)',
                      'Labour & Wages',
                      'Freight & Transport',
                      'Machinery Repairs & Spares',
                      'Packaging Materials',
                      'Factory Rent',
                      'Staff Salaries',
                      'Office & Admin'
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Amount (₹) <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="number"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value === '' ? '' : Number(e.target.value))}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="e.g. 5000"
                    className="w-full border border-neutral-300 rounded p-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Vendor / Payee</label>
                  <input
                    type="text"
                    value={expVendor}
                    onChange={(e) => setExpVendor(e.target.value)}
                    placeholder="Enter payee / vendor name"
                    className="w-full border border-neutral-300 rounded p-2"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Paid From</label>
                  <input
                    type="text"
                    value={expPaidFrom}
                    onChange={(e) => setExpPaidFrom(e.target.value)}
                    placeholder="Enter payment account or mode"
                    className="w-full border border-neutral-300 rounded p-2"
                  />
                </div>
              </div>
              <div>
                <label className="block text-neutral-700 font-medium mb-1">Description / Bill Notes</label>
                <textarea
                  rows={2}
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  placeholder="Enter expense details..."
                  className="w-full border border-neutral-300 rounded p-2"
                />
              </div>
            </>
          )}

          {currentType === 'Lead' && (
            <LeadFormFields
              formData={leadFormData}
              setFormData={setLeadFormData}
              errors={leadErrors}
              setErrors={setLeadErrors}
              products={products}
              isEdit={false}
            />
          )}

          {currentType === 'Customer' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Customer / Agency Name <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    placeholder="Enter customer / agency name"
                    className="w-full border border-neutral-300 rounded p-2"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Company / Firm Name</label>
                  <input
                    type="text"
                    value={custCompany}
                    onChange={(e) => setCustCompany(e.target.value)}
                    placeholder="Enter company / firm name"
                    className="w-full border border-neutral-300 rounded p-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Mobile</label>
                  <input
                    type="text"
                    value={custMobile}
                    onChange={(e) => setCustMobile(e.target.value)}
                    placeholder="Enter mobile number"
                    className="w-full border border-neutral-300 rounded p-2"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Email</label>
                  <input
                    type="email"
                    value={custEmail}
                    onChange={(e) => setCustEmail(e.target.value)}
                    placeholder="Enter email address"
                    className="w-full border border-neutral-300 rounded p-2"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">GSTIN</label>
                  <input
                    type="text"
                    value={custGstin}
                    onChange={(e) => setCustGstin(e.target.value)}
                    placeholder="Enter GSTIN number"
                    className="w-full border border-neutral-300 rounded p-2 font-mono uppercase"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">City</label>
                  <input
                    type="text"
                    value={custCity}
                    onChange={(e) => setCustCity(e.target.value)}
                    placeholder="Enter city"
                    className="w-full border border-neutral-300 rounded p-2"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">State</label>
                  <input
                    type="text"
                    value={custState}
                    onChange={(e) => setCustState(e.target.value)}
                    placeholder="Enter state"
                    className="w-full border border-neutral-300 rounded p-2"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Customer Type</label>
                  <CustomSelect
                    value={custType}
                    onChange={setCustType}
                    options={['Dealer', 'Supplier', 'Vendor', 'End User', 'Fertilizer']}
                  />
                </div>
              </div>

              <div>
                <label className="block text-neutral-700 font-medium mb-1">Credit Limit (₹)</label>
                <input
                  type="number"
                  value={custCreditLimit}
                  onChange={(e) => setCustCreditLimit(e.target.value === '' ? '' : Number(e.target.value))}
                  onWheel={(e) => e.currentTarget.blur()}
                  placeholder="e.g. 1000000"
                  className="w-full border border-neutral-300 rounded p-2"
                />
              </div>

              <div>
                <label className="block text-neutral-700 font-medium mb-1">Full Billing Address</label>
                <textarea
                  rows={2}
                  value={custBillingAddress}
                  onChange={(e) => setCustBillingAddress(e.target.value)}
                  placeholder="Enter full billing address"
                  className="w-full border border-neutral-300 rounded p-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-neutral-700 font-medium mb-1">Shipping Address</label>
                <textarea
                  rows={2}
                  value={custShippingAddress}
                  onChange={(e) => setCustShippingAddress(e.target.value)}
                  placeholder="Enter shipping address"
                  className="w-full border border-neutral-300 rounded p-2 text-xs"
                />
              </div>
            </>
          )}

          {/* Action Footer */}
          <div className="pt-3 border-t border-neutral-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsQuickAddOpen(false)}
              className="px-3 py-1.5 border border-neutral-300 hover:bg-neutral-100 rounded text-neutral-700 font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded font-medium flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Save &amp; Create</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
