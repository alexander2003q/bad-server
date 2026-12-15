import { NextFunction, Request, Response } from 'express'
import { QueryFilter } from 'mongoose'
import NotFoundError from '../errors/not-found-error'
import Order from '../models/order'
import User, { IUser } from '../models/user'
import { parsePositiveInteger } from '../middlewares/security'
import escapeRegExp from '../utils/escapeRegExp'
import { sanitizePlainText } from '../utils/sanitize'

const CUSTOMER_SORT_FIELDS = new Set([
    'createdAt',
    'lastOrderDate',
    'totalAmount',
    'orderCount',
    'name',
])

const numericFilter = (value: unknown) => {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : undefined
}

// Get GET /customers?page=2&limit=5&sort=totalAmount&order=desc&registrationDateFrom=2023-01-01&registrationDateTo=2023-12-31&lastOrderDateFrom=2023-01-01&lastOrderDateTo=2023-12-31&totalAmountFrom=100&totalAmountTo=1000&orderCountFrom=1&orderCountTo=10
export const getCustomers = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const {
            page = 1,
            limit = 10,
            sortField = 'createdAt',
            sortOrder = 'desc',
            registrationDateFrom,
            registrationDateTo,
            lastOrderDateFrom,
            lastOrderDateTo,
            totalAmountFrom,
            totalAmountTo,
            orderCountFrom,
            orderCountTo,
            search,
        } = req.query

        const currentPage = parsePositiveInteger(page, 1, 1_000_000)
        const pageSize = parsePositiveInteger(limit, 10, 10)

        const filters: QueryFilter<Partial<IUser>> = {}
        const registrationRange: { $gte?: Date; $lte?: Date } = {}
        const lastOrderRange: { $gte?: Date; $lte?: Date } = {}
        const totalRange: { $gte?: number; $lte?: number } = {}
        const orderCountRange: { $gte?: number; $lte?: number } = {}

        if (registrationDateFrom) {
            registrationRange.$gte = new Date(registrationDateFrom as string)
        }

        if (registrationDateTo) {
            const endOfDay = new Date(registrationDateTo as string)
            endOfDay.setHours(23, 59, 59, 999)
            registrationRange.$lte = endOfDay
        }

        if (lastOrderDateFrom) {
            lastOrderRange.$gte = new Date(lastOrderDateFrom as string)
        }

        if (lastOrderDateTo) {
            const endOfDay = new Date(lastOrderDateTo as string)
            endOfDay.setHours(23, 59, 59, 999)
            lastOrderRange.$lte = endOfDay
        }

        const minimumTotal = numericFilter(totalAmountFrom)
        if (minimumTotal !== undefined) {
            totalRange.$gte = minimumTotal
        }

        const maximumTotal = numericFilter(totalAmountTo)
        if (maximumTotal !== undefined) {
            totalRange.$lte = maximumTotal
        }

        const minimumOrderCount = numericFilter(orderCountFrom)
        if (minimumOrderCount !== undefined) {
            orderCountRange.$gte = minimumOrderCount
        }

        const maximumOrderCount = numericFilter(orderCountTo)
        if (maximumOrderCount !== undefined) {
            orderCountRange.$lte = maximumOrderCount
        }

        if (Object.keys(registrationRange).length) {
            filters.createdAt = registrationRange
        }
        if (Object.keys(lastOrderRange).length) {
            filters.lastOrderDate = lastOrderRange
        }
        if (Object.keys(totalRange).length) {
            filters.totalAmount = totalRange
        }
        if (Object.keys(orderCountRange).length) {
            filters.orderCount = orderCountRange
        }

        if (search) {
            const searchValue = String(search).slice(0, 100)
            const searchRegex = new RegExp(escapeRegExp(searchValue), 'i')
            const orders = await Order.find(
                {
                    $or: [{ deliveryAddress: searchRegex }],
                },
                '_id'
            )

            const orderIds = orders.map((order) => order._id)

            filters.$or = [
                { name: searchRegex },
                { lastOrder: { $in: orderIds } },
            ]
        }

        const sort: { [key: string]: any } = {}

        const safeSortField = CUSTOMER_SORT_FIELDS.has(String(sortField))
            ? String(sortField)
            : 'createdAt'
        if (sortOrder) {
            sort[safeSortField] = sortOrder === 'asc' ? 1 : -1
        }

        const options = {
            sort,
            skip: (currentPage - 1) * pageSize,
            limit: pageSize,
        }

        const users = await User.find(filters, null, options).populate([
            'orders',
            {
                path: 'lastOrder',
                populate: {
                    path: 'products',
                },
            },
            {
                path: 'lastOrder',
                populate: {
                    path: 'customer',
                },
            },
        ])

        const totalUsers = await User.countDocuments(filters)
        const totalPages = Math.ceil(totalUsers / pageSize)

        res.status(200).json({
            customers: users,
            pagination: {
                totalUsers,
                totalPages,
                currentPage,
                pageSize,
            },
        })
    } catch (error) {
        next(error)
    }
}

// Get /customers/:id
export const getCustomerById = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const user = await User.findById(req.params.id).populate([
            'orders',
            'lastOrder',
        ])
        res.status(200).json(user)
    } catch (error) {
        next(error)
    }
}

// Patch /customers/:id
export const updateCustomer = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const updates = {
            ...(req.body.name !== undefined && {
                name: sanitizePlainText(req.body.name),
            }),
            ...(req.body.email !== undefined && { email: req.body.email }),
            ...(req.body.phone !== undefined && { phone: req.body.phone }),
        }
        const updatedUser = await User.findByIdAndUpdate(
            req.params.id,
            { $set: updates },
            {
                returnDocument: 'after',
            }
        )
            .orFail(
                () =>
                    new NotFoundError(
                        'Пользователь по заданному id отсутствует в базе'
                    )
            )
            .populate(['orders', 'lastOrder'])
        res.status(200).json(updatedUser)
    } catch (error) {
        next(error)
    }
}

// Delete /customers/:id
export const deleteCustomer = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const deletedUser = await User.findByIdAndDelete(req.params.id).orFail(
            () =>
                new NotFoundError(
                    'Пользователь по заданному id отсутствует в базе'
                )
        )
        res.status(200).json(deletedUser)
    } catch (error) {
        next(error)
    }
}
