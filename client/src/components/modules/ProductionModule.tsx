import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Factory,
  Layers,
  Play,
  CheckCircle2,
  AlertTriangle,
  Search,
  ChevronRight,
  Sparkles,
  Boxes,
  Plus,
  Edit,
  Pencil,
  Trash2,
  Printer,
  X
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ConfirmModal } from '../modals/ConfirmModal';
import { ProductionOrder, ProductionBatch, BOM } from '../../types/erp';
import { ModuleHeader } from '../common/ModuleHeader';
import { CustomSelect } from '../common/CustomSelect';
import { sortByLatest } from '../../utils/sortUtils';

export const ProductionModule: React.FC = () => {
  const navigate = useNavigate();
  const {
    productionOrders,
    productionBatches,
    boms,
    rawMaterials,
    products,
    updateProductionOrder,
    deleteProductionOrder,
    updateProductionBatch,
    deleteProductionBatch,
    addBOM,
    updateBOM,
    deleteBOM,
    startProductionOrder,
    completeProductionOrder,
    approveProductionBatch,
    setPrintableDoc,
    setActiveModule,
    setIsDemoRunnerOpen
  } = useERP();

  const [activeTab, setActiveTab] = useState<'orders' | 'boms' | 'batches'>('orders');
  const [searchTerm, setSearchTerm] = useState('');
  const [showLogEntryModal, setShowLogEntryModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [entryOutputMT, setEntryOutputMT] = useState(25);
  const [entryLossMT, setEntryLossMT] = useState(0.5);

  // Edit/Delete Production Order State
  const [editingOrder, setEditingOrder] = useState<ProductionOrder | null>(null);
  const [deletingOrder, setDeletingOrder] = useState<ProductionOrder | null>(null);
  const [editOrderSupervisor, setEditOrderSupervisor] = useState('');
  const [editOrderLine, setEditOrderLine] = useState('');
  const [editOrderPriority, setEditOrderPriority] = useState<ProductionOrder['priority']>('Normal');
  const [editOrderStatus, setEditOrderStatus] = useState<ProductionOrder['status']>('Planned');

  // Edit/Delete Production Batch State
  const [editingBatch, setEditingBatch] = useState<ProductionBatch | null>(null);
  const [deletingBatch, setDeletingBatch] = useState<ProductionBatch | null>(null);
  const [editBatchQty, setEditBatchQty] = useState(0);
  const [editBatchStorage, setEditBatchStorage] = useState('');

  // Edit/Delete/Add BOM State
  const [editingBOM, setEditingBOM] = useState<BOM | null>(null);
  const [deletingBOM, setDeletingBOM] = useState<BOM | null>(null);
  const [showAddBOMModal, setShowAddBOMModal] = useState(false);
  const [bomProductId, setBomProductId] = useState('');
  const [bomProductName, setBomProductName] = useState('');
  const [bomVersion, setBomVersion] = useState('v1.0');
  const [bomCost, setBomCost] = useState(0);
  const [bomLabourCost, setBomLabourCost] = useState(0);
  const [bomPowerCost, setBomPowerCost] = useState(0);
  const [bomPackagingCost, setBomPackagingCost] = useState(0);
  const [bomOverheadCost, setBomOverheadCost] = useState(0);
  const [bomNotes, setBomNotes] = useState('');
  const [bomItems, setBomItems] = useState<any[]>([]);

  const filteredOrders = sortByLatest(productionOrders.filter(po =>
    po.productionOrderNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
    po.productName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    po.productionLine.toLowerCase().includes(searchTerm.toLowerCase())
  ));

  const handleOpenEntry = (po: any) => {
    setSelectedOrder(po);
    setEntryOutputMT(po.targetQuantityMT);
    setEntryLossMT(Number((po.targetQuantityMT * 0.02).toFixed(2)));
    setShowLogEntryModal(true);
  };

  const submitProductionEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    completeProductionOrder(selectedOrder.id, Number(entryOutputMT), `Run finished with ${entryLossMT} MT process loss.`);
    setShowLogEntryModal(false);
    setActiveModule('CRM & Sales');
    navigate('/sales?tab=analytics');
  };

  // Production Order handlers
  const openEditOrderModal = (po: ProductionOrder) => {
    setEditingOrder(po);
    setEditOrderSupervisor(po.supervisor);
    setEditOrderLine(po.productionLine);
    setEditOrderPriority(po.priority);
    setEditOrderStatus(po.status);
  };

  const handleSaveOrderEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    await updateProductionOrder(editingOrder.id, {
      supervisor: editOrderSupervisor,
      productionLine: editOrderLine,
      priority: editOrderPriority,
      status: editOrderStatus
    });
    setEditingOrder(null);
  };

  const handleDeleteOrderConfirm = async () => {
    if (!deletingOrder) return;
    const id = deletingOrder.id;
    setDeletingOrder(null);
    await deleteProductionOrder(id);
  };

  // Production Batch handlers
  const openEditBatchModal = (b: ProductionBatch) => {
    setEditingBatch(b);
    setEditBatchQty(b.quantityProducedMT);
    setEditBatchStorage(b.storageLocation);
  };

  const handleSaveBatchEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBatch) return;
    await updateProductionBatch(editingBatch.id, {
      quantityProducedMT: Number(editBatchQty),
      storageLocation: editBatchStorage
    });
    setEditingBatch(null);
  };


  const handleDeleteBatchConfirm = async () => {
    if (!deletingBatch) return;
    const id = deletingBatch.id;
    setDeletingBatch(null);
    await deleteProductionBatch(id);
  };

  // BOM Handlers
  const resetBOMForm = () => {
    setBomProductId('');
    setBomProductName('');
    setBomVersion('v1.0');
    setBomCost(0);
    setBomLabourCost(0);
    setBomPowerCost(0);
    setBomPackagingCost(0);
    setBomOverheadCost(0);
    setBomNotes('');
    setBomItems([]);
  };

  const openEditBOMModal = (b: BOM) => {
    setEditingBOM(b);
    setBomProductId(b.productId || '');
    setBomProductName(b.productName);
    setBomVersion(b.version);
    setBomCost(b.totalStandardCostPerMT);
    setBomLabourCost(b.labourCostPerMT || 350);
    setBomPowerCost(b.powerElectricityCostPerMT || 250);
    setBomPackagingCost(b.packagingCostPerMT || 270);
    setBomOverheadCost(b.overheadCostPerMT || 150);
    setBomItems(b.items || []);
    setBomNotes(b.notes || '');
  };

  const handleSaveBOMEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBOM) return;
    const rmCost = bomItems.reduce((acc, item) => acc + ((item.quantityPerMT || 0) * (item.costPerUnit || 0)), 0);
    const totalCost = rmCost + Number(bomLabourCost) + Number(bomPowerCost) + Number(bomPackagingCost) + Number(bomOverheadCost);
    await updateBOM(editingBOM.id, {
      productId: bomProductId || editingBOM.productId,
      productName: bomProductName || editingBOM.productName,
      version: bomVersion,
      items: bomItems,
      totalRawMaterialCostPerMT: rmCost,
      labourCostPerMT: Number(bomLabourCost),
      powerElectricityCostPerMT: Number(bomPowerCost),
      packagingCostPerMT: Number(bomPackagingCost),
      overheadCostPerMT: Number(bomOverheadCost),
      totalStandardCostPerMT: totalCost || Number(bomCost),
      notes: bomNotes
    });
    setEditingBOM(null);
    resetBOMForm();
  };

  const handleDeleteBOMConfirm = async () => {
    if (!deletingBOM) return;
    const id = deletingBOM.id;
    setDeletingBOM(null);
    await deleteBOM(id);
  };

  const handleCreateBOM = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const targetProd = products.find(p => p.id === bomProductId || p.productName === bomProductName) || products[0];
      const finalProdName = targetProd ? targetProd.productName : (bomProductName || 'Custom Product');
      const finalProdId = targetProd ? targetProd.id : `prod-${Date.now()}`;

      const rmCost = bomItems.reduce((acc, item) => acc + ((item.quantityPerMT || 0) * (item.costPerUnit || 0)), 0);
      const totalCost = rmCost + Number(bomLabourCost) + Number(bomPowerCost) + Number(bomPackagingCost) + Number(bomOverheadCost);

      const itemsToSave = bomItems.length > 0 ? bomItems : (rawMaterials[0] ? [{
        rawMaterialId: rawMaterials[0].id,
        rawMaterialName: rawMaterials[0].materialName,
        quantityPerMT: 1000,
        unit: rawMaterials[0].unit,
        costPerUnit: rawMaterials[0].averageCost,
        wastagePercent: 1.0
      }] : []);

      await addBOM({
        productId: finalProdId,
        productName: finalProdName,
        version: bomVersion,
        batchYieldMT: 1,
        processLossPercent: 2.0,
        totalStandardCostPerMT: totalCost || Number(bomCost),
        totalRawMaterialCostPerMT: rmCost,
        labourCostPerMT: Number(bomLabourCost),
        powerElectricityCostPerMT: Number(bomPowerCost),
        packagingCostPerMT: Number(bomPackagingCost),
        packagingBagsPerMT: 20,
        overheadCostPerMT: Number(bomOverheadCost),
        isActive: true,
        items: itemsToSave,
        notes: bomNotes || 'Standard mfg formulation.'
      });
      setShowAddBOMModal(false);
      resetBOMForm();
    } catch (err) {
      console.error("Failed to create BOM:", err);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showLogEntryModal) {
          setShowLogEntryModal(false);
          setSelectedOrder(null);
        }
        if (editingOrder) setEditingOrder(null);
        if (editingBatch) setEditingBatch(null);
        if (showAddBOMModal || editingBOM) {
          setShowAddBOMModal(false);
          setEditingBOM(null);
          resetBOMForm();
        }
        if (deletingOrder) setDeletingOrder(null);
        if (deletingBatch) setDeletingBatch(null);
        if (deletingBOM) setDeletingBOM(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showLogEntryModal, editingOrder, editingBatch, showAddBOMModal, editingBOM, deletingOrder, deletingBatch, deletingBOM]);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <ModuleHeader
        tabs={
          <div className="flex items-center justify-between border-b border-neutral-200 pb-2">
            <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
              <button
                onClick={() => setActiveTab('orders')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${activeTab === 'orders' ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                  }`}
              >
                Production Orders ({productionOrders.length})
              </button>
              <button
                onClick={() => setActiveTab('boms')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${activeTab === 'boms' ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                  }`}
              >
                Bill of Materials (BOM Recipes) ({boms.length})
              </button>
              <button
                onClick={() => setActiveTab('batches')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${activeTab === 'batches' ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                  }`}
              >
                Produced Batches &amp; Yield ({productionBatches.length})
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2" />
              <input
                type="text"
                placeholder="Search orders, line, product..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="text-xs pl-8 pr-3 py-1 bg-white border border-neutral-200 rounded-md w-60 outline-none text-neutral-800"
              />
            </div>
          </div>
        }
      >
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-neutral-900">
              Manufacturing &amp; Production Management
            </h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono">
              Granulation &amp; Pulverizing Lines
            </span>
          </div>
          <p className="text-xs text-neutral-500 mt-0.5">
            Automatic BOM explosion, material shortage check, production entry logging, yield and efficiency tracking.
          </p>
        </div>
      </ModuleHeader>

      {/* TAB 1: PRODUCTION ORDERS */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-center min-w-[850px]">
                <thead>
                  <tr className="bg-neutral-50 border-b border-neutral-200 font-semibold text-neutral-600 whitespace-nowrap">
                    <th className="text-center p-3">Order &amp; Line</th>
                    <th className="text-center p-3">Product Name</th>
                    <th className="p-3 text-center">Target Output</th>
                    <th className="text-center p-3">Supervisor</th>
                    <th className="text-center p-3">Priority</th>
                    <th className="text-center p-3">Material Check</th>
                    <th className="text-center p-3">Status</th>
                    <th className="p-3 text-center">Production Action</th>
                    <th className="p-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 whitespace-nowrap">
                  {filteredOrders.map(po => (
                    <tr key={po.id} className="hover:bg-neutral-50/70 transition-colors">
                      <td className="text-center p-3">
                        <div className="font-mono font-bold text-neutral-900">{po.productionOrderNumber}</div>
                        <div className="text-[11px] text-neutral-500 font-mono">{po.productionLine}</div>
                      </td>
                      <td className="text-center p-3">
                        <div className="font-semibold text-neutral-900">{po.productName}</div>
                        <div className="text-[10px] text-neutral-400 font-mono">Dates: {po.plannedStartDate} → {po.plannedEndDate}</div>
                      </td>
                      <td className="p-3 text-center font-mono tabular-nums font-bold text-sm text-neutral-900">
                        {po.targetQuantityMT} MT
                      </td>
                      <td className="text-center p-3 text-neutral-700">{po.supervisor}</td>
                      <td className="text-center p-3">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded uppercase ${po.priority === 'Urgent' ? 'bg-rose-100 text-rose-800 font-bold' :
                            po.priority === 'High' ? 'bg-amber-100 text-amber-800' :
                              'bg-neutral-100 text-neutral-700'
                          }`}>
                          {po.priority}
                        </span>
                      </td>
                      <td className="text-center p-3">
                        {po.hasMaterialShortage ? (
                          <span className="text-[11px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                            Shortage Detected
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                            Materials Verified ✓
                          </span>
                        )}
                      </td>
                      <td className="text-center p-3">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded uppercase tracking-wider ${po.status === 'Completed' ? 'bg-emerald-100 text-emerald-800' :
                            po.status === 'In Production' ? 'bg-amber-100 text-amber-800 animate-pulse' :
                              'bg-neutral-100 text-neutral-700'
                          }`}>
                          {po.status}
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        {po.status === 'Planned' || po.status === 'Material Ready' ? (
                          <button
                            onClick={() => startProductionOrder(po.id)}
                            className="px-2.5 py-1 bg-neutral-900 hover:bg-neutral-800 text-white rounded text-[11px] font-semibold flex items-center gap-1 mx-auto cursor-pointer"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>Issue &amp; Start</span>
                          </button>
                        ) : po.status === 'In Production' ? (
                          <button
                            onClick={() => handleOpenEntry(po)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold flex items-center gap-1 mx-auto cursor-pointer shadow-2xs"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Log Entry</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-emerald-700 font-mono font-medium">
                            Batch {po.actualBatchNumber || 'Produced'}
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => openEditOrderModal(po)}
                            className="p-1 bg-white border border-neutral-300 hover:bg-neutral-100 rounded text-neutral-700 cursor-pointer shadow-2xs"
                            title="Edit Order"
                          >
                            <Edit className="w-3.5 h-3.5 text-neutral-600" />
                          </button>
                          <button
                            onClick={() => setDeletingOrder(po)}
                            className="p-1 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded text-rose-700 cursor-pointer shadow-2xs"
                            title="Delete Order"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredOrders.length === 0 && (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-neutral-500">
                        <p className="mb-2 text-xs">No Production Orders found.</p>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveModule('CRM & Sales');
                            navigate('/sales?tab=analytics');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-xs font-semibold cursor-pointer shadow-xs"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Create from Sales Order</span>
                        </button>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BOM RECIPES */}
      {activeTab === 'boms' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => {
                setBomProductName('');
                setBomVersion('v1.0');
                setBomCost(4350);
                setBomNotes('');
                setShowAddBOMModal(true);
              }}
              className="px-3.5 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create New BOM</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {boms.length > 0 ? (
              sortByLatest(boms).map(bom => (
                <div key={bom.id} className="bg-white border border-neutral-200 rounded-xl p-4 text-xs space-y-3">
                  <div className="flex items-center justify-between border-b border-neutral-100 pb-2">
                    <div>
                      <h3 className="font-bold text-neutral-900 text-sm">{bom.productName}</h3>
                      <div className="text-[11px] text-neutral-500 font-mono">{bom.version} · Base Yield: 1 MT</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="font-bold text-sm font-mono text-neutral-900">
                          ₹{bom.totalStandardCostPerMT.toLocaleString('en-IN')}/MT
                        </div>
                        <div className="text-[10px] text-neutral-400">Total Standard Mfg Cost</div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => openEditBOMModal(bom)}
                          className="p-1 bg-white border border-neutral-300 hover:bg-neutral-100 rounded text-neutral-700 cursor-pointer shadow-2xs"
                          title="Edit BOM"
                        >
                          <Edit className="w-3.5 h-3.5 text-neutral-600" />
                        </button>
                        <button
                          onClick={() => setDeletingBOM(bom)}
                          className="p-1 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded text-rose-700 cursor-pointer shadow-2xs"
                          title="Delete BOM"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="font-semibold text-neutral-700 mb-1">Raw Material Recipe per 1 MT Output:</div>
                    <div className="bg-neutral-50 border border-neutral-200 rounded p-2 space-y-1">
                      {(bom.items || []).map((item, idx) => (
                        <div key={idx} className="flex justify-between items-center text-[11px]">
                          <span className="text-neutral-800 font-medium">{item.rawMaterialName}</span>
                          <span className="font-mono text-neutral-600 font-semibold">{item.quantityPerMT} {item.unit}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1 border-t border-neutral-100 text-[11px]">
                    <div className="bg-neutral-50 p-2 rounded">
                      <div className="text-neutral-500">RM Cost:</div>
                      <div className="font-mono font-bold text-neutral-800">₹{bom.totalRawMaterialCostPerMT}</div>
                    </div>
                    <div className="bg-neutral-50 p-2 rounded">
                      <div className="text-neutral-500">Power &amp; Labour:</div>
                      <div className="font-mono font-bold text-neutral-800">₹{(bom.labourCostPerMT || 0) + (bom.powerElectricityCostPerMT || 0)}</div>
                    </div>
                    <div className="bg-neutral-50 p-2 rounded">
                      <div className="text-neutral-500">Packaging:</div>
                      <div className="font-mono font-bold text-neutral-800">₹{bom.packagingCostPerMT || 0}</div>
                    </div>
                  </div>

                  {bom.notes && (
                    <div className="text-[10px] text-neutral-500 italic bg-amber-50/50 p-2 rounded border border-amber-100">
                      Notes: {bom.notes}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="col-span-2 p-8 text-center text-neutral-400 italic text-xs bg-white rounded-xl border border-neutral-200">
                No BOM recipes found. Click "Create New BOM" to define a manufacturing recipe.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: BATCHES */}
      {activeTab === 'batches' && (
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-center">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 font-semibold text-neutral-600">
                  <th className="text-center p-3">Batch Number</th>
                  <th className="text-center p-3">Product Name</th>
                  <th className="text-center p-3">Mfg Date</th>
                  <th className="p-3 text-center">Produced Qty</th>
                  <th className="p-3 text-center">Std vs Actual Cost</th>
                  <th className="text-center p-3">Storage Bay</th>
                  <th className="text-center p-3">Batch Status</th>
                  <th className="p-3 text-center">Inventory Status</th>
                  <th className="p-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {sortByLatest(productionBatches).map(b => (
                  <tr key={b.id} className="hover:bg-neutral-50/70 transition-colors">
                    <td className="text-center p-3">
                      <span className="font-mono font-bold text-emerald-800">{b.batchNumber}</span>
                      <div className="text-[10px] text-neutral-400 font-mono">Ref: {b.productionOrderId}</div>
                    </td>
                    <td className="text-center p-3 font-medium text-neutral-900">{b.productName}</td>
                    <td className="text-center p-3 text-neutral-600">{b.productionDate}</td>
                    <td className="p-3 text-center font-mono tabular-nums font-bold text-sm text-neutral-900">
                      {b.quantityProducedMT} MT
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums">
                      <div className="text-neutral-500">Std: ₹{b.standardCostPerMT}</div>
                      <div className="font-bold text-emerald-700">Act: ₹{b.actualCostPerMT}</div>
                    </td>
                    <td className="text-center p-3 text-neutral-700">{b.storageLocation}</td>
                    <td className="text-center p-3">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded uppercase bg-emerald-100 text-emerald-800 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>In Stock</span>
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">Released to FG</span>
                        <button
                          onClick={() => setPrintableDoc({ type: 'batch_cert', data: b })}
                          className="p-1 hover:bg-neutral-100 rounded text-neutral-500 hover:text-neutral-800 cursor-pointer"
                          title="Print Batch Report"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => openEditBatchModal(b)}
                          className="p-1 bg-white border border-neutral-300 hover:bg-neutral-100 rounded text-neutral-700 cursor-pointer shadow-2xs"
                          title="Edit Batch"
                        >
                          <Edit className="w-3.5 h-3.5 text-neutral-600" />
                        </button>
                        <button
                          onClick={() => setDeletingBatch(b)}
                          className="p-1 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded text-rose-700 cursor-pointer shadow-2xs"
                          title="Delete Batch"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {productionBatches.length === 0 && (
                  <tr>
                    <td colSpan={9} className="p-8 text-center text-neutral-500">
                      <p className="mb-2 text-xs">No Production Batches found.</p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('orders')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-xs font-semibold cursor-pointer shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Log Batch from Production Order</span>
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PRODUCTION ENTRY MODAL */}
      {showLogEntryModal && selectedOrder && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) { setShowLogEntryModal(false); setSelectedOrder(null); } }}
          className="fixed inset-0 z-50 overflow-y-auto bg-neutral-900/60 backdrop-blur-xs p-4 sm:p-6 flex items-start justify-center animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-neutral-200 w-full max-w-lg p-5 text-xs my-auto"
          >
            <h3 className="text-sm font-bold text-neutral-900 mb-1">
              Log Production Entry for {selectedOrder.productionOrderNumber}
            </h3>
            <p className="text-[11px] text-neutral-500 mb-4">
              Product: {selectedOrder.productName} · Target: {selectedOrder.targetQuantityMT} MT
            </p>

            <form onSubmit={submitProductionEntry} className="space-y-3">
              {(() => {
                const output = Number(entryOutputMT) || 0;
                const loss = Number(entryLossMT) || 0;
                const totalFeed = output + loss;

                const yieldVal = totalFeed > 0 ? (output / totalFeed) * 100 : 0;
                const lossVal = totalFeed > 0 ? (loss / totalFeed) * 100 : 0;
                const target = Number(selectedOrder?.targetQuantityMT) || 0;
                const efficiencyVal = target > 0 ? (output / target) * 100 : 0;

                // 2 decimal point precision ensures Yield % + Loss % always perfectly totals 100.00%
                const yieldPercent = yieldVal.toFixed(2);
                const lossPercent = lossVal.toFixed(2);
                const efficiencyPercent = efficiencyVal.toFixed(2);

                return (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-neutral-700 font-medium mb-1">
                          Finished Goods Output (MT) <span className="text-red-500 font-bold">*</span>
                        </label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={entryOutputMT}
                          onChange={(e) => setEntryOutputMT(e.target.value === '' ? ('' as any) : Number(e.target.value))}
                          className="w-full border border-neutral-300 rounded p-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-neutral-700 font-medium mb-1">Process Loss / Dust (MT)</label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={entryLossMT}
                          onChange={(e) => setEntryLossMT(e.target.value === '' ? ('' as any) : Number(e.target.value))}
                          className="w-full border border-neutral-300 rounded p-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="p-3 bg-neutral-50 border border-neutral-200 rounded space-y-1.5 text-[11px]">
                      <div className="flex justify-between items-center text-neutral-600">
                        <span>Total Material Processed:</span>
                        <span className="font-mono font-semibold text-neutral-800">
                          {totalFeed.toFixed(2)} MT <span className="text-[10px] text-neutral-400 font-normal">({output.toFixed(2)} FG + {loss.toFixed(2)} Loss)</span>
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-neutral-600">Calculated Yield %:</span>
                        <span className="font-mono font-bold text-emerald-700">
                          {yieldPercent}%
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-neutral-600">Process Loss / Dust %:</span>
                        <span className="font-mono font-bold text-amber-700">
                          {lossPercent}%
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-neutral-600">Production Efficiency:</span>
                        <span className="font-mono font-bold text-neutral-900">
                          {efficiencyPercent}% <span className="text-[10px] text-neutral-400 font-normal">(Target: {target} MT)</span>
                        </span>
                      </div>
                    </div>
                  </>
                );
              })()}

              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded text-[11px] text-emerald-800">
                <strong>Automation Note:</strong> Submitting will generate a new Production Batch and update finished goods inventory automatically.
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setShowLogEntryModal(false)}
                  className="px-3 py-1.5 border border-neutral-300 rounded text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white font-semibold rounded cursor-pointer"
                >
                  Generate Batch &amp; Dispatch to Logistics
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT PRODUCTION ORDER MODAL */}
      {editingOrder && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setEditingOrder(null); }}
          className="fixed inset-0 z-50 overflow-y-auto bg-neutral-900/60 backdrop-blur-xs p-4 sm:p-6 flex items-start justify-center animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-neutral-200 w-full max-w-lg p-5 text-xs my-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 mb-4">
              <h3 className="text-sm font-bold text-neutral-900">
                Edit Production Order ({editingOrder.productionOrderNumber})
              </h3>
              <button onClick={() => setEditingOrder(null)} className="text-neutral-400 hover:text-neutral-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveOrderEdit} className="space-y-3">
              <div>
                <label className="block text-neutral-700 font-medium mb-1">
                  Supervisor <span className="text-red-500 font-bold">*</span>
                </label>
                <input
                  type="text"
                  value={editOrderSupervisor}
                  onChange={(e) => setEditOrderSupervisor(e.target.value)}
                  required
                  className="w-full border border-neutral-300 rounded p-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-neutral-700 font-medium mb-1">
                  Production Line <span className="text-red-500 font-bold">*</span>
                </label>
                <input
                  type="text"
                  value={editOrderLine}
                  onChange={(e) => setEditOrderLine(e.target.value)}
                  required
                  className="w-full border border-neutral-300 rounded p-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Priority</label>
                  <CustomSelect
                    value={editOrderPriority}
                    onChange={(val) => setEditOrderPriority(val as any)}
                    options={['Normal', 'High', 'Urgent']}
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Status</label>
                  <CustomSelect
                    value={editOrderStatus}
                    onChange={(val) => setEditOrderStatus(val as any)}
                    options={['Planned', 'Material Ready', 'In Production', 'Completed']}
                  />
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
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

      {/* EDIT PRODUCTION BATCH MODAL */}
      {editingBatch && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setEditingBatch(null); }}
          className="fixed inset-0 z-50 overflow-y-auto bg-neutral-900/60 backdrop-blur-xs p-4 sm:p-6 flex items-start justify-center animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-neutral-200 w-full max-w-lg p-5 text-xs my-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 mb-4">
              <h3 className="text-sm font-bold text-neutral-900">
                Edit Production Batch ({editingBatch.batchNumber})
              </h3>
              <button onClick={() => setEditingBatch(null)} className="text-neutral-400 hover:text-neutral-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBatchEdit} className="space-y-3">
              <div>
                <label className="block text-neutral-700 font-medium mb-1">
                  Quantity Produced (MT) <span className="text-red-500 font-bold">*</span>
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={editBatchQty}
                  onChange={(e) => setEditBatchQty(Number(e.target.value))}
                  required
                  className="w-full border border-neutral-300 rounded p-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-neutral-700 font-medium mb-1">
                  Storage Location Bay <span className="text-red-500 font-bold">*</span>
                </label>
                <input
                  type="text"
                  value={editBatchStorage}
                  onChange={(e) => setEditBatchStorage(e.target.value)}
                  required
                  className="w-full border border-neutral-300 rounded p-2 text-xs"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setEditingBatch(null)}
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

      {/* CREATE / EDIT BOM MODAL */}
      {(showAddBOMModal || editingBOM) && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowAddBOMModal(false);
              setEditingBOM(null);
              resetBOMForm();
            }
          }}
          className="fixed inset-0 z-50 overflow-y-auto bg-neutral-900/60 backdrop-blur-xs p-4 sm:p-6 flex items-start justify-center animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-neutral-200 w-full max-w-xl p-5 text-xs my-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 mb-4">
              <h3 className="text-sm font-bold text-neutral-900">
                {editingBOM ? `Edit BOM Recipe (${editingBOM.productName})` : 'Create New BOM Recipe'}
              </h3>
              <button
                onClick={() => {
                  setShowAddBOMModal(false);
                  setEditingBOM(null);
                  resetBOMForm();
                }}
                className="text-neutral-400 hover:text-neutral-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={editingBOM ? handleSaveBOMEdit : handleCreateBOM} className="space-y-3 max-h-[75vh] overflow-y-auto pr-1">
              <div>
                <label className="block text-neutral-700 font-medium mb-1">
                  Output Product <span className="text-red-500 font-bold">*</span>
                </label>
                {products.length > 0 ? (
                  <CustomSelect
                    value={bomProductId}
                    onChange={(val) => {
                      setBomProductId(val);
                      const prod = products.find(p => p.id === val);
                      if (prod) setBomProductName(prod.productName);
                    }}
                    placeholder="Select Product Output"
                    options={products.map(p => ({ value: p.id, label: `${p.productName} (${p.category})` }))}
                  />
                ) : (
                  <input
                    type="text"
                    value={bomProductName}
                    onChange={(e) => setBomProductName(e.target.value)}
                    required
                    placeholder="Enter product name"
                    className="w-full border border-neutral-300 rounded p-2 text-xs"
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">
                    Recipe Version <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    value={bomVersion}
                    onChange={(e) => setBomVersion(e.target.value)}
                    required
                    className="w-full border border-neutral-300 rounded p-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Labour Cost / MT (₹)</label>
                  <input
                    type="number"
                    value={bomLabourCost}
                    onChange={(e) => setBomLabourCost(Number(e.target.value))}
                    required
                    className="w-full border border-neutral-300 rounded p-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Power (₹/MT)</label>
                  <input
                    type="number"
                    value={bomPowerCost}
                    onChange={(e) => setBomPowerCost(Number(e.target.value))}
                    className="w-full border border-neutral-300 rounded p-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Packaging (₹)</label>
                  <input
                    type="number"
                    value={bomPackagingCost}
                    onChange={(e) => setBomPackagingCost(Number(e.target.value))}
                    className="w-full border border-neutral-300 rounded p-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Overhead (₹)</label>
                  <input
                    type="number"
                    value={bomOverheadCost}
                    onChange={(e) => setBomOverheadCost(Number(e.target.value))}
                    className="w-full border border-neutral-300 rounded p-2 text-xs"
                  />
                </div>
              </div>

              {/* Raw Material Component Section */}
              <div className="border border-neutral-200 rounded-lg p-3 bg-neutral-50/70 space-y-2.5">
                <div className="flex items-center justify-between pb-2 border-b border-neutral-200">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-neutral-800 text-xs">Raw Material Inputs</span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-neutral-200 text-neutral-700 font-mono">
                        {bomItems.length} {bomItems.length === 1 ? 'component' : 'components'}
                      </span>
                    </div>
                    <span className="text-[10px] text-neutral-500 block mt-0.5">
                      Ingredients required per 1 MT of finished output
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const firstRM = rawMaterials[0];
                      setBomItems(prev => [...prev, {
                        rawMaterialId: firstRM?.id || 'rm-1',
                        rawMaterialName: firstRM?.materialName || 'Bentonite Ore',
                        quantityPerMT: 1000,
                        unit: firstRM?.unit || 'KG',
                        costPerUnit: firstRM?.averageCost || 3.5,
                        wastagePercent: 1.0
                      }]);
                    }}
                    className="px-2.5 py-1 bg-white hover:bg-emerald-50 text-emerald-700 hover:text-emerald-800 border border-emerald-300 rounded text-[11px] font-semibold flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Component</span>
                  </button>
                </div>

                {bomItems.length > 0 ? (
                  <div className="space-y-2">
                    {/* Column Headers for sm+ screens */}
                    <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-[10px] font-semibold text-neutral-500 px-1">
                      <span className="col-span-6">Raw Material Component</span>
                      <span className="col-span-5">Quantity Required (per MT Output)</span>
                      <span className="col-span-1 text-center">Action</span>
                    </div>

                    {/* Component Row Items */}
                    {bomItems.map((item, idx) => (
                      <div
                        key={idx}
                        className="bg-white border border-neutral-200 rounded-lg p-2.5 sm:p-2 sm:grid sm:grid-cols-12 gap-2 items-center shadow-2xs space-y-2 sm:space-y-0"
                      >
                        {/* Material Dropdown */}
                        <div className="sm:col-span-6">
                          <label className="block sm:hidden text-[10px] font-medium text-neutral-500 mb-1">
                            Raw Material
                          </label>
                          <CustomSelect
                            value={item.rawMaterialId}
                            onChange={(val) => {
                              const rm = rawMaterials.find(r => r.id === val);
                              const updated = [...bomItems];
                              updated[idx] = {
                                ...updated[idx],
                                rawMaterialId: val,
                                rawMaterialName: rm?.materialName || updated[idx].rawMaterialName,
                                unit: rm?.unit || updated[idx].unit,
                                costPerUnit: rm?.averageCost || updated[idx].costPerUnit
                              };
                              setBomItems(updated);
                            }}
                            options={rawMaterials.map(r => ({ value: r.id, label: `${r.materialName} (${r.sku})` }))}
                          />
                        </div>

                        {/* Quantity Input with Integrated Unit Addon */}
                        <div className="sm:col-span-5 flex items-center gap-1.5">
                          <div className="flex-1">
                            <label className="block sm:hidden text-[10px] font-medium text-neutral-500 mb-1">
                              Quantity Required (per MT Output)
                            </label>
                            <div className="flex items-center border border-neutral-300 rounded overflow-hidden focus-within:border-neutral-900 bg-white">
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="0.0"
                                title="Quantity required per 1 MT of finished output"
                                aria-label="Raw material quantity required per MT of output"
                                value={item.quantityPerMT}
                                onChange={(e) => {
                                  const updated = [...bomItems];
                                  updated[idx].quantityPerMT = Math.max(0, parseFloat(e.target.value) || 0);
                                  setBomItems(updated);
                                }}
                                className="w-full p-1.5 text-xs font-mono outline-none bg-transparent"
                              />
                              <span className="px-2 py-1.5 bg-neutral-100 border-l border-neutral-200 text-neutral-600 font-mono text-[10px] font-semibold select-none whitespace-nowrap">
                                {item.unit || 'KG'}
                              </span>
                            </div>
                          </div>

                          {/* Mobile Remove Button */}
                          <button
                            type="button"
                            onClick={() => setBomItems(prev => prev.filter((_, i) => i !== idx))}
                            title="Remove component"
                            aria-label="Remove component"
                            className="sm:hidden mt-4 p-1 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded text-rose-700 transition-colors cursor-pointer shadow-2xs"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                          </button>
                        </div>

                        {/* Desktop Remove Button */}
                        <div className="hidden sm:flex sm:col-span-1 justify-center">
                          <button
                            type="button"
                            onClick={() => setBomItems(prev => prev.filter((_, i) => i !== idx))}
                            title="Remove component"
                            aria-label="Remove component"
                            className="p-1 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded text-rose-700 transition-colors cursor-pointer shadow-2xs"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-5 px-3 border border-dashed border-neutral-300 rounded-lg bg-white/60">
                    <p className="text-xs text-neutral-500 font-medium">No raw material components added yet.</p>
                    <p className="text-[10px] text-neutral-400 mt-0.5">Click "+ Add Component" above to specify required ingredients.</p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-neutral-700 font-medium mb-1">Formulation Notes</label>
                <textarea
                  rows={2}
                  value={bomNotes}
                  onChange={(e) => setBomNotes(e.target.value)}
                  className="w-full border border-neutral-300 rounded p-2 text-xs"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddBOMModal(false);
                    setEditingBOM(null);
                    resetBOMForm();
                  }}
                  className="px-3.5 py-1.5 border border-neutral-300 rounded text-neutral-700 hover:bg-neutral-50 cursor-pointer font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white font-semibold rounded cursor-pointer"
                >
                  {editingBOM ? 'Save Changes' : 'Create BOM Recipe'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE MODALS */}
      <ConfirmModal
        isOpen={!!deletingOrder}
        title="Delete Production Order"
        message={`Are you sure you want to delete order ${deletingOrder?.productionOrderNumber}?`}
        confirmText="Delete Order"
        onConfirm={handleDeleteOrderConfirm}
        onClose={() => setDeletingOrder(null)}
      />

      <ConfirmModal
        isOpen={!!deletingBatch}
        title="Delete Production Batch"
        message={`Are you sure you want to delete batch ${deletingBatch?.batchNumber}?`}
        confirmText="Delete Batch"
        onConfirm={handleDeleteBatchConfirm}
        onClose={() => setDeletingBatch(null)}
      />

      <ConfirmModal
        isOpen={!!deletingBOM}
        title="Delete BOM Recipe"
        message={`Are you sure you want to delete BOM for ${deletingBOM?.productName}?`}
        confirmText="Delete BOM"
        onConfirm={handleDeleteBOMConfirm}
        onClose={() => setDeletingBOM(null)}
      />
    </div>
  );
};

