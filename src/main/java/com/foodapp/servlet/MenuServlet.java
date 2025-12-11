package com.foodapp.servlet;

import com.foodapp.util.DBUtil;
import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import java.io.PrintWriter;
import java.sql.*;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.io.IOException;

@WebServlet("/api/menu")
public class MenuServlet extends HttpServlet {

    private final Gson gson = new GsonBuilder().disableHtmlEscaping().create();

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        String idParam = req.getParameter("restaurantId");
        if (idParam == null) {
            resp.sendError(HttpServletResponse.SC_BAD_REQUEST, "Missing restaurantId");
            return;
        }

        int restaurantId;
        try {
            restaurantId = Integer.parseInt(idParam);
        } catch(NumberFormatException e) {
            resp.sendError(HttpServletResponse.SC_BAD_REQUEST, "Invalid restaurantId");
            return;
        }

        resp.setCharacterEncoding("UTF-8");
        resp.setContentType("application/json");
        try (PrintWriter w = resp.getWriter()) {
            List<Map<String,Object>> items = readMenuForRestaurant(restaurantId);
            w.write(gson.toJson(items));
        } catch (SQLException ex) {
            ex.printStackTrace();
            resp.sendError(HttpServletResponse.SC_INTERNAL_SERVER_ERROR, ex.getMessage());
        }
    }

    private List<Map<String,Object>> readMenuForRestaurant(int rid) throws SQLException {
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
                    m.put("imageUrl", img); // duplicate with camelCase for frontend
                    out.add(m);
                }
            }
        }
        return out;
    }
}
