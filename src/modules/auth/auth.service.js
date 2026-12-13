import prisma from "../../db/prisma.js";
import { ApiError } from "../../utils/api-error.js";
import bcrypt from "bcrypt";

const isUsernameTaken = async (username) => {
    const existingUser = await prisma.user.findUnique({
        where: {
            username
        }
    });

    return Boolean(existingUser);
};

const hashPassword = async (password) => {
    const saltRounds = 12;

    return await bcrypt.hash(password, saltRounds);
};

const createUser = async ({ username, password }) => {
    return await prisma.user.create({
        data: {
            username,
            password
        },
        select: {
            id: true,
            username: true,
            role: true,
            createdAt: true
        }
    });
};

const registerUser = async ({ username, password }) => {
    const usernameTaken = await isUsernameTaken(username);

    if (usernameTaken) {
        throw new ApiError(409, "Username already taken");
    }

    const hashedPassword = await hashPassword(password);

    const user = await createUser({
        username,
        password: hashedPassword
    });

    return user;
};


export {
    isUsernameTaken,
    hashPassword,
    createUser,
    registerUser
};