import cloudinary from "../config/cloudinary.js";

// Upload an image to Cloudinary
const uploadImage = async (fileBuffer, folder) => {
    return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
            {
                folder,
                resource_type: "image"
            },
            (error, result) => {
                if (error) {
                    return reject(error);
                }

                resolve({
                    url: result.secure_url,
                    publicId: result.public_id
                });
            }
        );

        uploadStream.end(fileBuffer);
    });
};

// Delete an image from Cloudinary
const deleteImage = async (publicId) => {
    if (!publicId) return;

    return cloudinary.uploader.destroy(publicId, {
        resource_type: "image"
    });
};

export { uploadImage, deleteImage };
