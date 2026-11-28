export const FARM_RECORD = {
  harvest_date: "2026-10-01",
  location: "Jenin",
  olive_type: "Nabali",
  quantity: 100,
  cultivation_method: "organic",
  irrigation_method: "rain-fed",
  fertilizer_details: "compost",
  pesticide_details: "none",
  harvesting_method: "hand-picked",
  quality_details: "grade A",
};

export const MILL_LISTING = {
  pressing_date: "2026-10-05",
  extraction_method: "cold press",
  output_quantity: 20,
  oil_quality: "extra virgin",
  packaging_details: "drums",
  qr_code_reference: "QR-1",
};

export const STORAGE_LISTING = {
  quantity_released: 20,
  storage_end_date: "2026-12-01",
  product_condition: "good",
  packaging_condition: "sealed",
  loading_details: "pallet",
};

export const SHIPMENT_LISTING = {
  quantity_shipped: 20,
  shipment_details: "container",
  product_condition: "good",
  packaging_condition: "sealed",
};

export const RECEIPTS = {
  Mill: {
    arrival_condition: "good",
    quantity_received: 99,
    olive_quality: "A",
    storage_condition: "cool",
  },
  Storage: {
    quantity_received: 20,
    storage_start_date: "2026-10-08",
    expected_duration: 90,
    conditions: "cool",
    product_condition: "good",
  },
  Exporter: {
    quantity_received: 20,
    shipment_arrival_details: "arrived",
    received_product_details: "ok",
    product_condition: "good",
  },
  Importer: {
    quantity_received: 20,
    shipment_arrival_details: "arrived",
    received_product_details: "ok",
    product_condition: "good",
  },
  Retailer: {
    quantity_received: 20,
    final_receipt_details: "on the shelf",
    product_condition: "good",
  },
};

const PICKUP = {
  truck_details: "Truck 7",
  quantity_picked_up: 100,
  loading_details: "loaded",
  transport_conditions: "cool",
};

export const OLIVE_PICKUP = {
  ...PICKUP,
  pickup_condition: "good",
  olive_condition: "fresh",
};

export const OIL_PICKUP = {
  ...PICKUP,
  oil_condition: "clear",
  packaging_condition: "sealed",
};

const DELIVERY = {
  quantity_delivered: 90,
  unloading_details: "unloaded",
  transport_conditions: "cool",
};

export const OLIVE_DELIVERY = { ...DELIVERY, olive_condition: "fresh" };

export const OIL_DELIVERY = {
  ...DELIVERY,
  oil_condition: "clear",
  packaging_condition: "sealed",
};
