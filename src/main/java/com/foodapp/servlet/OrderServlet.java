package com.foodapp.servlet;

import java.io.BufferedReader;
import java.io.IOException;

import com.foodapp.dao.OrderDAO;
import com.foodapp.model.Order;
import com.foodapp.model.OrderItem;
import com.google.gson.Gson;

import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

@WebServlet(name = "OrderServlet", urlPatterns = {"/api/orders"})
public class OrderServlet extends HttpServlet {
    private final Gson gson = new Gson();

    
    
    HttpSession s = req.getSession(false);
    if (s == null || s.getAttribute("userId") == null) {
        resp.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        resp.getWriter().write("{\"ok\":false,\"error\":\"Login required\"}");
        return;
    }
    int userId = (int) s.getAttribute("userId");
    // optionally associate order.customer_id with this user (extend customer_order table)
    // you can set order.setCustomerId(userId) and persist that in OrderDAO if schema supports it.

    @Override
    protected void doPost(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        resp.setContentType("application/json; charset=utf-8");

        try (BufferedReader reader = req.getReader()) {
            Order input = gson.fromJson(reader, Order.class);

            if (input == null
                || input.getCustomerName() == null || input.getCustomerName().trim().isEmpty()
                || input.getPhone() == null || input.getPhone().trim().isEmpty()
                || input.getAddress() == null || input.getAddress().trim().isEmpty()
                || input.getItems() == null || input.getItems().isEmpty()) {
                resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                resp.getWriter().write("{\"ok\":false,\"error\":\"Missing required fields or empty cart\"}");
                return;
            }

            if (input.getTotal() == null) {
                double tot = 0;
                for (OrderItem it : input.getItems()) {
                    double price = it.getUnitPrice() == null ? 0.0 : it.getUnitPrice();
                    int qty = it.getQty() == null ? 1 : it.getQty();
                    tot += price * qty;
                }
                input.setTotal(tot);
            }

            try {
                OrderDAO dao = new OrderDAO();
                long orderId = dao.createOrderWithItems(input, input.getItems());
                resp.setStatus(HttpServletResponse.SC_CREATED);
                resp.getWriter().write("{\"ok\":true, \"orderId\":" + orderId + "}");
            } catch (Exception e) {
                resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
                String msg = e.getMessage() == null ? "internal error" : e.getMessage().replace("\"", "\\\"");
                resp.getWriter().write("{\"ok\":false, \"error\":\"" + msg + "\"}");
            }

        } catch (Exception ex) {
            ex.printStackTrace();
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            String msg = ex.getMessage() == null ? "server error" : ex.getMessage().replace("\"", "\\\"");
            resp.getWriter().write("{\"ok\":false,\"error\":\"" + msg + "\"}");
        }
    }
}
	