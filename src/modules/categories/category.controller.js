import {
    createCategory,
    getAllCategories,
    getCategoryById,
    updateCategory,
    deleteCategory
} from "./category.service.js";

import { ApiResponse } from "../../utils/api-response.js";

// Create category
const create = async (c) => {
    const { name } = c.req.valid("json");

    const category = await createCategory({ name });

    return c.json(
        new ApiResponse(201, category, "Category created successfully"),
        201
    );
};

// Get all categories
const getAll = async (c) => {
    const categories = await getAllCategories();

    return c.json(
        new ApiResponse(200, categories, "Categories fetched successfully"),
        200
    );
};

// Get category by ID
const getById = async (c) => {
    const categoryId = Number(c.req.param("id"));

    const category = await getCategoryById(categoryId);

    return c.json(
        new ApiResponse(200, category, "Category fetched successfully"),
        200
    );
};

// Update category
const update = async (c) => {
    const categoryId = Number(c.req.param("id"));
    const { name } = c.req.valid("json");

    const category = await updateCategory({
        categoryId,
        name
    });

    return c.json(
        new ApiResponse(200, category, "Category updated successfully"),
        200
    );
};

// Delete category
const remove = async (c) => {
    const categoryId = Number(c.req.param("id"));

    await deleteCategory(categoryId);

    return c.json(
        new ApiResponse(200, null, "Category deleted successfully"),
        200
    );
};

export { create, getAll, getById, update, remove };
