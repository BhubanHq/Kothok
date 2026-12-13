import prisma from "../../db/prisma.js";
import { ApiError } from "../../utils/api-error.js";
import { uploadImage, deleteImage } from "../../utils/image.util.js";
import { fileTypeFromBuffer } from "file-type";

const uploadProfilePicture = async ({ userId, file }) => {
    // 1. Check whether a file was provided
    if (!file) {
        throw new ApiError(400, "Profile picture is required");
    }

    // 2. Check file size (2 MB maximum)
    const MAX_FILE_SIZE = 2 * 1024 * 1024;

    if (file.size > MAX_FILE_SIZE) {
        throw new ApiError(400, "Image cannot exceed 2 MB");
    }

    // 3. Read the file into a buffer
    const fileBuffer = Buffer.from(await file.arrayBuffer());

    // 4. Detect the actual file type
    const fileType = await fileTypeFromBuffer(fileBuffer);

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!fileType || !allowedTypes.includes(fileType.mime)) {
        throw new ApiError(
            400,
            "Only JPEG, PNG and WebP images are allowed"
        );
    }

    // 5. Find the users
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            profilePicture: true,
            profilePictureId: true
        }
    });

    if (!user) {
        throw new ApiError(404, "User not found");
    }

    // 6. Upload the new image to Cloudinary
    const uploadedImage = await uploadImage(
        fileBuffer,
        "blog-platform/profiles"
    );

    try {
        // 7. Update the database
        const updatedUser = await prisma.user.update({
            where: { id: userId },
            data: {
                profilePicture: uploadedImage.url,
                profilePictureId: uploadedImage.publicId
            },
            select: {
                id: true,
                username: true,
                profilePicture: true,
                profilePictureId: true
            }
        });

        // 8. Delete the previous image after DB update succeeds
        if (user.profilePictureId) {
            try {
                await deleteImage(user.profilePictureId);
            } catch (error) {
                console.error("Failed to delete old profile picture:", error);
            }
        }

        return updatedUser;

    } catch (error) {
        // 9. If DB update fails, clean up the newly uploaded image
        try {
            await deleteImage(uploadedImage.publicId);
        } catch (cleanupError) {
            console.error("Failed to clean up uploaded image:", cleanupError);
        }

        throw error;
    }
};


const deleteProfilePicture = async (userId) => {
    // 1. Find the user
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            profilePictureId: true
        }
    });

    if (!user) {
        throw new ApiError(404, "User not found");
    }

    // 2. Remove the picture references from the database
    const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: {
            profilePicture: null,
            profilePictureId: null
        },
        select: {
            id: true,
            username: true,
            profilePicture: true,
            profilePictureId: true
        }
    });

    // 3. Delete the image from Cloudinary
    if (user.profilePictureId) {
        try {
            await deleteImage(user.profilePictureId);
        } catch (error) {
            console.error("Failed to delete profile picture from Cloudinary:", error);
        }
    }

    return updatedUser;
};

const getMyProfile = async (userId) => {
    const user = await prisma.user.findUnique({
        where: {
            id: userId
        },
        select: {
            id: true,
            username: true,
            role: true,
            profilePicture: true,
            createdAt: true,
            updatedAt: true
        }
    });

    if (!user) {
        throw new ApiError(404, "User not found");
    }

    return user;
};

const updateMyBio = async ({ userId, bio }) => {
    const user = await prisma.user.findUnique({
        where: {
            id: userId
        },
        select: {
            id: true
        }
    });

    if (!user) {
        throw new ApiError(404, "User not found");
    }

    const updatedUser = await prisma.user.update({
        where: {
            id: userId
        },
        data: {
            bio
        },
        select: {
            id: true,
            username: true,
            bio: true,
            profilePicture: true
        }
    });

    return updatedUser;
};

const getPublicProfile = async (username) => {
    const user = await prisma.user.findUnique({
        where: {
            username
        },
        select: {
            id: true,
            username: true,
            bio: true,
            profilePicture: true,
            createdAt: true,
            _count: {
                select: {
                    posts: {
                        where: {
                            status: "PUBLISHED"
                        }
                    }
                }
            }
        }
    });

    if (!user) {
        throw new ApiError(404, "User not found");
    }

    return {
        id: user.id,
        username: user.username,
        bio: user.bio,
        profilePicture: user.profilePicture,
        joinedAt: user.createdAt,
        publishedPostCount: user._count.posts
    };
};

const getUserPublishedPosts = async ({ username, page, limit }) => {
    // 1. Check whether the user exists
    const user = await prisma.user.findUnique({
        where: {
            username
        },
        select: {
            id: true
        }
    });

    if (!user) {
        throw new ApiError(404, "User not found");
    }

    // 2. Calculate pagination
    const skip = (page - 1) * limit;

    // 3. Fetch published posts
    const [posts, totalPosts] = await Promise.all([
        prisma.post.findMany({
            where: {
                authorId: user.id,
                status: "PUBLISHED"
            },
            select: {
                id: true,
                title: true,
                slug: true,
                content: true,
                coverImage: true,
                createdAt: true,
                updatedAt: true,
                category: {
                    select: {
                        id: true,
                        name: true
                    }
                },
                _count: {
                    select: {
                        likes: true,
                        comments: true
                    }
                }
            },
            orderBy: {
                createdAt: "desc"
            },
            skip,
            take: limit
        }),

        prisma.post.count({
            where: {
                authorId: user.id,
                status: "PUBLISHED"
            }
        })
    ]);

    // 4. Return posts and pagination information
    return {
        posts,
        pagination: {
            totalPosts,
            currentPage: page,
            totalPages: Math.ceil(totalPosts / limit),
            limit,
            hasNextPage: page < Math.ceil(totalPosts / limit),
            hasPreviousPage: page > 1
        }
    };
};

export { uploadProfilePicture, deleteProfilePicture, getMyProfile, updateMyBio, getPublicProfile, getUserPublishedPosts };
