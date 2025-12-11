package com.foodapp.servlet;

import com.foodapp.dao.MenuItemDAO;
import com.foodapp.model.CartItem;
import com.foodapp.model.MenuItem;
import com.google.gson.Gson;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.PrintWriter;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

@WebServlet("/api/cart/*")
public class CartServlet extends HttpServlet {

    private final Gson gson = new Gson();
    private MenuItemDAO menuItemDAO;

    @Override
    public void init() throws ServletException {
        menuItemDAO = new MenuItemDAO();
    }

    @SuppressWarnings("unchecked")
    private List<CartItem> getCart(HttpSession session) {
        Object obj = session.getAttribute("cart");
        if (obj == null) {
            List<CartItem> cart = new ArrayList<>();
            session.setAttribute("cart", cart);
            return cart;
        }
        return (List<CartItem>) obj;
    }

    // ---------- GET /api/cart  -> return full cart JSON ----------
    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        HttpSession session = req.getSession();
        List<CartItem> cart = getCart(session);

        double total = 0;
        int totalQty = 0;
        for (CartItem ci : cart) {
            total += ci.getLineTotal();
            totalQty += ci.getQuantity();
        }

        JsonObject root = new JsonObject();
        root.addProperty("total", total);
        root.addProperty("totalQuantity", totalQty);
        root.add("items", gson.toJsonTree(cart));

        resp.setContentType("application/json");
        resp.setCharacterEncoding("UTF-8");
        resp.getWriter().write(gson.toJson(root));
    }

    // ---------- POST /api/cart/... ----------
    @Override
    protected void doPost(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        String path = req.getPathInfo(); // /add, /update, /remove

        if ("/add".equals(path)) {
            handleAdd(req, resp);
        } else if ("/update".equals(path)) {
            handleUpdate(req, resp);
        } else if ("/remove".equals(path)) {
            handleRemove(req, resp);
        } else {
            resp.sendError(HttpServletResponse.SC_NOT_FOUND, "Unknown cart operation");
        }
    }

    private JsonObject readJsonBody(HttpServletRequest req) throws IOException {
        StringBuilder sb = new StringBuilder();
        try (BufferedReader reader = req.getReader()) {
            String line;
            while ((line = reader.readLine()) != null) {
                sb.append(line);
            }
        }
        return JsonParser.parseString(sb.toString()).getAsJsonObject();
    }

    private void writeCartResponse(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        HttpSession session = req.getSession();
        List<CartItem> cart = getCart(session);
        double total = 0;
        int totalQty = 0;
        for (CartItem ci : cart) {
            total += ci.getLineTotal();
            totalQty += ci.getQuantity();
        }

        JsonObject root = new JsonObject();
        root.addProperty("total", total);
        root.addProperty("totalQuantity", totalQty);
        root.add("items", gson.toJsonTree(cart));

        resp.setContentType("application/json");
        resp.setCharacterEncoding("UTF-8");
        PrintWriter out = resp.getWriter();
        out.write(gson.toJson(root));
    }

    private void handleAdd(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        JsonObject body = readJsonBody(req);
        int menuItemId = body.get("menuItemId").getAsInt();
        int quantity = body.get("quantity").getAsInt();

        MenuItem item = menuItemDAO.findById(menuItemId);
        if (item == null) {
            resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            JsonObject err = new JsonObject();
            err.addProperty("error", "Menu item not found");
            resp.setContentType("application/json");
            resp.getWriter().write(gson.toJson(err));
            return;
        }

        HttpSession session = req.getSession();
        List<CartItem> cart = getCart(session);

        boolean found = false;
        for (CartItem ci : cart) {
            if (ci.getItem().getId() == menuItemId) {
                ci.setQuantity(ci.getQuantity() + quantity);
                found = true;
                break;
            }
        }
        if (!found) {
            cart.add(new CartItem(item, quantity));
        }

        writeCartResponse(req, resp);
    }

    private void handleUpdate(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        JsonObject body = readJsonBody(req);
        int menuItemId = body.get("menuItemId").getAsInt();
        int quantity = body.get("quantity").getAsInt();

        HttpSession session = req.getSession();
        List<CartItem> cart = getCart(session);

        Iterator<CartItem> it = cart.iterator();
        while (it.hasNext()) {
            CartItem ci = it.next();
            if (ci.getItem().getId() == menuItemId) {
                if (quantity <= 0) {
                    it.remove();
                } else {
                    ci.setQuantity(quantity);
                }
                break;
            }
        }

        writeCartResponse(req, resp);
    }

    private void handleRemove(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        JsonObject body = readJsonBody(req);
        int menuItemId = body.get("menuItemId").getAsInt();

        HttpSession session = req.getSession();
        List<CartItem> cart = getCart(session);

        cart.removeIf(ci -> ci.getItem().getId() == menuItemId);

        writeCartResponse(req, resp);
    }
}
