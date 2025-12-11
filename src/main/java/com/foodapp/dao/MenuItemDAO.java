package com.foodapp.dao;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;

import com.foodapp.model.MenuItem;
import com.foodapp.util.DBUtil;

public class MenuItemDAO {

    private static final String FIND_BY_RESTAURANT =
            "SELECT id, restaurant_id, name, description, price " +
            "FROM menu_item WHERE restaurant_id = ?";

    public List<MenuItem> findByRestaurantId(int restaurantId) {
        List<MenuItem> list = new ArrayList<>();

        try (Connection conn = DBUtil.getConnection();
             PreparedStatement ps = conn.prepareStatement(FIND_BY_RESTAURANT)) {

            ps.setInt(1, restaurantId);
            ResultSet rs = ps.executeQuery();

            while (rs.next()) {
                MenuItem m = new MenuItem();
                m.setId(rs.getInt("id"));
                m.setRestaurantId(rs.getInt("restaurant_id"));
                m.setName(rs.getString("name"));
                m.setDescription(rs.getString("description"));
                m.setPrice(rs.getDouble("price"));
                list.add(m);
            }

        } catch (SQLException e) {
            e.printStackTrace();
        }

        return list;
    }
    public List<MenuItem> findByRestaurantId1(int restaurantId) throws SQLException {
        List<MenuItem> list = new ArrayList<>();

        String sql = "SELECT id, restaurant_id, name, description, price FROM menu_item WHERE restaurant_id = ?";

        try (Connection conn = DBUtil.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {

            ps.setInt(1, restaurantId);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    MenuItem m = new MenuItem();
                    m.setId(rs.getInt("id"));
                    m.setRestaurantId(rs.getInt("restaurant_id"));
                    m.setName(rs.getString("name"));
                    m.setDescription(rs.getString("description"));
                    m.setPrice(rs.getDouble("price"));
                   
                    list.add(m);
                }
            }
        }
        return list;
    }

	public MenuItem findById(int menuItemId) {
		// TODO Auto-generated method stub
		return null;
	}
}
