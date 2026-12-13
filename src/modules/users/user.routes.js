import { Hono } from "hono";
import { authMiddleware } from "../../middlewares/auth.middleware.js";
import { uploadPicture, removePicture, getProfile, updateBio, getPublicUserProfile, getUserPosts } from "./user.controller.js";
import {zValidator} from "@hono/zod-validator";
import {publicProfileSchema, updateBioSchema, usernameSchema, getUserPostsSchema} from "./user.validation.js";

const userRoutes = new Hono();

// Upload or replace profile picture
userRoutes.post(
    "/users/me/profile-picture",
    authMiddleware,
    uploadPicture
);

// Delete profile picture
userRoutes.delete(
    "/users/me/profile-picture",
    authMiddleware,
    removePicture
);

userRoutes.get(
    "/users/me",
    authMiddleware,
    getProfile
)

// Update own bio
userRoutes.patch(
    "/users/me/bio",
    authMiddleware,
    zValidator("json", updateBioSchema),
    updateBio
);

// Get public user profile
userRoutes.get(
    "/users/:username",
    zValidator("param", publicProfileSchema),
    getPublicUserProfile
);

// Get a user's published posts
userRoutes.get(
    "/users/:username/posts",
    zValidator("param", getUserPostsSchema),
    getUserPosts
);

export default userRoutes;
