import { uploadProfilePicture, deleteProfilePicture, getMyProfile, updateMyBio, getPublicProfile, getUserPublishedPosts } from "./user.service.js";
import { ApiResponse } from "../../utils/api-response.js";

const uploadPicture = async (c) => {
    // Get the authenticated users
    const user = c.get("user");

    // Read multipart/form-data
    const body = await c.req.parseBody();

    // Get the uploaded image
    const file = body.image;

    // Call the service
    const result = await uploadProfilePicture({
        userId: user.id,
        file
    });

    return c.json(
        new ApiResponse(
            200,
            result,
            "Profile picture uploaded successfully"
        ),
        200
    );
};


const removePicture = async (c) => {
    // Get authenticated user
    const user = c.get("user");

    // Call service
    const result = await deleteProfilePicture(user.id);

    return c.json(
        new ApiResponse(
            200,
            result,
            "Profile picture deleted successfully"
        ),
        200
    );
};

const getProfile = async (c) => {
    const user = c.get("user");

    const result = await getMyProfile(user.id);

    return c.json(
        new ApiResponse(
            200,
            result,
            "Profile fetched successfully"
        ),
        200
    );
}

const updateBio = async (c) => {
    // Get authenticated user
    const user = c.get("user");

    // Get validated request body
    const { bio } = c.req.valid("json");

    // Call service
    const result = await updateMyBio({
        userId: user.id,
        bio
    });

    return c.json(
        new ApiResponse(
            200,
            result,
            "Bio updated successfully"
        ),
        200
    );
};

const getPublicUserProfile = async (c) => {
    const { username } = c.req.valid("param");

    const result = await getPublicProfile(username);

    return c.json(
        new ApiResponse(
            200,
            result,
            "Public profile fetched successfully"
        ),
        200
    );
};

const getUserPosts = async (c) => {
    // Get validated parameters
    const { username, page, limit } = c.req.valid("param");

    // Call service
    const result = await getUserPublishedPosts({
        username,
        page,
        limit
    });

    return c.json(
        new ApiResponse(
            200,
            result,
            "User posts fetched successfully"
        ),
        200
    );
};

export { uploadPicture, removePicture, getProfile, updateBio, getPublicUserProfile, getUserPosts };
