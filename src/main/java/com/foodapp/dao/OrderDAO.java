package com.foodapp.dao;

import com.foodapp.model.Order;
import com.foodapp.model.OrderItem;
import com.foodapp.util.DBUtil;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.List;

public class OrderDAO {

    public long createOrderWithItems(Order order, List<OrderItem> items) throws Exception {
        final String insertOrderSql =
            "INSERT INTO customer_order (customer_name, phone, address, total, status) VALUES (?, ?, ?, ?, ?)";
        final String insertItemSql =
            "INSERT INTO order_item (order_id, menu_item_id, quantity, unit_price) VALUES (?, ?, ?, ?)";

        try (Connection conn = DBUtil.getConnection();
             PreparedStatement psOrder = conn.prepareStatement(insertOrderSql, Statement.RETURN_GENERATED_KEYS);
             PreparedStatement psItem = conn.prepareStatement(insertItemSql)) {

            conn.setAutoCommit(false);

            // Insert order
            psOrder.setString(1, order.getCustomerName());
            psOrder.setString(2, order.getPhone());
            psOrder.setString(3, order.getAddress());
            psOrder.setDouble(4, order.getTotal() == null ? 0.0 : order.getTotal());
            psOrder.setString(5, order.getStatus() == null ? "NEW" : order.getStatus());
            psOrder.executeUpdate();

            long orderId;
            try (ResultSet rs = psOrder.getGeneratedKeys()) {
                if (rs.next()) {
                    orderId = rs.getLong(1);
                } else {
                    conn.rollback();
                    throw new Exception("Failed to retrieve generated order id");
                }
            }

            // Insert order items
            for (OrderItem it : items) {
                psItem.setLong(1, orderId);
                psItem.setLong(2, it.getMenuItemId() == null ? 0 : it.getMenuItemId());
                psItem.setInt(3, it.getQty() == null ? 1 : it.getQty());
                psItem.setDouble(4, it.getUnitPrice() == null ? 0.0 : it.getUnitPrice());
                psItem.addBatch();
            }
            psItem.executeBatch();

            conn.commit();
            return orderId;
        } catch (Exception ex) {
            throw ex;
        }
    }
}
