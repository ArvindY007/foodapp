package com.foodapp.dao;

import com.foodapp.model.CartItem;
import com.foodapp.model.MenuItem;
import jakarta.servlet.http.HttpSession;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

public class CartItemDAO {

    @SuppressWarnings("unchecked")
    public List<CartItem> getCart(HttpSession session) {
        List<CartItem> cart = (List<CartItem>) session.getAttribute("cart");
        if (cart == null) {
            cart = new ArrayList<>();
            session.setAttribute("cart", cart);
        }
        return cart;
    }

    public void addItem(HttpSession session, MenuItem item, int quantity) {
        List<CartItem> cart = getCart(session);

        Optional<CartItem> existing =
                cart.stream().filter(ci -> ci.getItem().getId() == item.getId()).findFirst();

        if (existing.isPresent()) {
            existing.get().setQuantity(existing.get().getQuantity() + quantity);
        } else {
            cart.add(new CartItem(item, quantity));
        }
    }

    public void updateItem(HttpSession session, MenuItem item, int quantity) {
        List<CartItem> cart = getCart(session);

        cart.removeIf(ci -> ci.getItem().getId() == item.getId());

        if (quantity > 0) {
            cart.add(new CartItem(item, quantity));
        }
    }

    public void removeItem(HttpSession session, int menuItemId) {
        List<CartItem> cart = getCart(session);
        cart.removeIf(ci -> ci.getItem().getId() == menuItemId);
    }

    public void clearCart(HttpSession session) {
        session.removeAttribute("cart");
    }
}
