package com.foodapp.model;

public class OrderItem {
    private Integer menuItemId;
    private Integer qty;
    private Double unitPrice;

    public OrderItem() {}

    public OrderItem(Integer menuItemId, Integer qty, Double unitPrice) {
        this.menuItemId = menuItemId;
        this.qty = qty;
        this.unitPrice = unitPrice;
    }

    public Integer getMenuItemId() { return menuItemId; }
    public void setMenuItemId(Integer menuItemId) { this.menuItemId = menuItemId; }

    public Integer getQty() { return qty; }
    public void setQty(Integer qty) { this.qty = qty; }

    public Double getUnitPrice() { return unitPrice; }
    public void setUnitPrice(Double unitPrice) { this.unitPrice = unitPrice; }
}
