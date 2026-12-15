import { NextFunction, Request, Response } from 'express'
import { constants } from 'http2'
import { Error as MongooseError } from 'mongoose'
import { join } from 'path'
import BadRequestError from '../errors/bad-request-error'
import ConflictError from '../errors/conflict-error'
import NotFoundError from '../errors/not-found-error'
import Product from '../models/product'
import movingFile from '../utils/movingFile'
import { parsePositiveInteger } from '../middlewares/security'
import { sanitizePlainText, sanitizeRichText } from '../utils/sanitize'

// GET /product
const getProducts = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { page = 1, limit = 5 } = req.query
        const currentPage = parsePositiveInteger(page, 1, 1_000_000)
        const pageSize = parsePositiveInteger(limit, 5, 10)
        const options = {
            skip: (currentPage - 1) * pageSize,
            limit: pageSize,
        }
        const products = await Product.find({}, null, options)
        const totalProducts = await Product.countDocuments({})
        const totalPages = Math.ceil(totalProducts / pageSize)
        res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
        return res.send({
            items: products,
            pagination: {
                totalProducts,
                totalPages,
                currentPage,
                pageSize,
            },
        })
    } catch (err) {
        return next(err)
    }
}

// POST /product
const createProduct = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { description, category, price, title, image } = req.body

        // Переносим картинку из временной папки
        if (image) {
            await movingFile(
                image.fileName,
                join(__dirname, `../public/${process.env.UPLOAD_PATH_TEMP}`),
                join(__dirname, `../public/${process.env.UPLOAD_PATH}`)
            )
        }

        const product = await Product.create({
            description: sanitizeRichText(description),
            image: {
                fileName: image.fileName,
                originalName: sanitizePlainText(image.originalName),
            },
            category: sanitizePlainText(category),
            price,
            title: sanitizePlainText(title),
        })
        return res.status(constants.HTTP_STATUS_CREATED).send(product)
    } catch (error) {
        if (error instanceof MongooseError.ValidationError) {
            return next(new BadRequestError(error.message))
        }
        if (error instanceof Error && error.message.includes('E11000')) {
            return next(
                new ConflictError('Товар с таким заголовком уже существует')
            )
        }
        return next(error)
    }
}

// TODO: Добавить guard admin
// PUT /product
const updateProduct = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { productId } = req.params
        const { image } = req.body

        // Переносим картинку из временной папки
        if (image) {
            await movingFile(
                image.fileName,
                join(__dirname, `../public/${process.env.UPLOAD_PATH_TEMP}`),
                join(__dirname, `../public/${process.env.UPLOAD_PATH}`)
            )
        }

        const sanitizedBody = {
            ...req.body,
            ...(req.body.title && {
                title: sanitizePlainText(req.body.title),
            }),
            ...(req.body.category && {
                category: sanitizePlainText(req.body.category),
            }),
            ...(req.body.description !== undefined && {
                description: sanitizeRichText(req.body.description),
            }),
            ...(req.body.image && {
                image: {
                    fileName: req.body.image.fileName,
                    originalName: sanitizePlainText(
                        req.body.image.originalName
                    ),
                },
            }),
        }

        const product = await Product.findByIdAndUpdate(
            productId,
            {
                $set: {
                    ...sanitizedBody,
                    price:
                        req.body.price !== undefined ? req.body.price : null,
                    image: sanitizedBody.image,
                },
            },
            { runValidators: true, returnDocument: 'after' }
        ).orFail(() => new NotFoundError('Нет товара по заданному id'))
        return res.send(product)
    } catch (error) {
        if (error instanceof MongooseError.ValidationError) {
            return next(new BadRequestError(error.message))
        }
        if (error instanceof MongooseError.CastError) {
            return next(new BadRequestError('Передан не валидный ID товара'))
        }
        if (error instanceof Error && error.message.includes('E11000')) {
            return next(
                new ConflictError('Товар с таким заголовком уже существует')
            )
        }
        return next(error)
    }
}

// TODO: Добавить guard admin
// DELETE /product
const deleteProduct = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { productId } = req.params
        const product = await Product.findByIdAndDelete(productId).orFail(
            () => new NotFoundError('Нет товара по заданному id')
        )
        return res.send(product)
    } catch (error) {
        if (error instanceof MongooseError.CastError) {
            return next(new BadRequestError('Передан не валидный ID товара'))
        }
        return next(error)
    }
}

export { createProduct, deleteProduct, getProducts, updateProduct }
