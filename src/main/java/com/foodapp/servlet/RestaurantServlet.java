package com.foodapp.servlet;

import com.foodapp.util.DBUtil;
import com.google.gson.Gson;
import com.google.gson.GsonBuilder;

import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import java.io.IOException;
import java.io.PrintWriter;
import java.sql.*;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@WebServlet("/api/restaurants/*")
public class RestaurantServlet extends HttpServlet {

    // Use Gson that does not escape HTML characters (keeps = & etc)
    private final Gson gson = new GsonBuilder().disableHtmlEscaping().create();

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        resp.setCharacterEncoding("UTF-8");
        resp.setContentType("application/json");

        String path = req.getPathInfo(); // may be null or "/"
        try {
            if (path == null || "/".equals(path)) {
                // list all restaurants
                try (PrintWriter w = resp.getWriter()) {
                    List<Map<String,Object>> rests = readAllRestaurants();
                    w.write(gson.toJson(rests));
                }
                return;
            }

            String[] parts = path.split("/");
            // expecting /{id}/menu
            if (parts.length >= 3 && !"".equals(parts[1]) && "menu".equals(parts[2])) {
                String id = parts[1];
                try (PrintWriter w = resp.getWriter()) {
                    List<Map<String,Object>> menu = readMenuForRestaurant(id);
                    w.write(gson.toJson(menu));
                }
                return;
            }

            // fallback
            resp.sendError(HttpServletResponse.SC_NOT_FOUND, "Not found");
        } catch (SQLException ex) {
            ex.printStackTrace();
            resp.sendError(HttpServletResponse.SC_INTERNAL_SERVER_ERROR, "DB error: " + ex.getMessage());
        } catch (Exception e) {
            e.printStackTrace();
            resp.sendError(HttpServletResponse.SC_INTERNAL_SERVER_ERROR, e.getMessage());
        }
    }

    private List<Map<String,Object>> readAllRestaurants() throws SQLException {
        String sql = "SELECT id, name, address, image_url FROM restaurants ORDER BY id";
        List<Map<String,Object>> out = new ArrayList<>();
        try (Connection conn = DBUtil.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {

            while (rs.next()) {
                Map<String,Object> m = new LinkedHashMap<>();
                m.put("id", rs.getInt("id"));
                m.put("name", rs.getString("name"));
                m.put("address", rs.getString("address"));
                String img = rs.getString("image_url");
                // include both snake_case and camelCase for frontend compatibility
                m.put("image_url", img);
                m.put("imageUrl", img);
                out.add(m);
            }
        }
        return out;
    }

    private List<Map<String,Object>> readMenuForRestaurant(String restaurantId) throws SQLException {
        int rid;
        try {
            rid = Integer.parseInt(restaurantId);
        } catch (NumberFormatException e) {
            return new ArrayList<>();
        }

        String sql = "SELECT id, restaurant_id, name, description, price, image_url FROM menu_item WHERE restaurant_id = ? ORDER BY id";
        List<Map<String,Object>> out = new ArrayList<>();
        try (Connection conn = DBUtil.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {

            ps.setInt(1, rid);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    Map<String,Object> m = new LinkedHashMap<>();
                    m.put("id", rs.getInt("id"));
                    m.put("restaurant_id", rs.getInt("restaurant_id"));
                    m.put("name", rs.getString("name"));
                    m.put("description", rs.getString("description"));
                    m.put("price", rs.getDouble("price"));
                    String img = rs.getString("image_url");
                    m.put("image_url", img);
                    m.put("imageUrl", img);
                    out.add(m);
                }
            }
        }
        return out;
    }
}
