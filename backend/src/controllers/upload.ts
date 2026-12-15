import { NextFunction, Request, Response } from 'express'
import { unlink } from 'fs/promises'
import { constants } from 'http2'
import { basename } from 'path'
import sharp from 'sharp'
import BadRequestError from '../errors/bad-request-error'
import { sanitizePlainText } from '../utils/sanitize'

export const uploadFile = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    if (!req.file) {
        return next(new BadRequestError('Файл не загружен'))
    }

    const removeInvalidFile = () => unlink(req.file!.path).catch(() => undefined)

    try {
        if (req.file.size <= 2 * 1024) {
            await removeInvalidFile()
            return next(new BadRequestError('Размер изображения слишком мал'))
        }

        const metadata = await sharp(req.file.path, {
            limitInputPixels: 40_000_000,
        }).metadata()
        const allowedFormats = ['png', 'jpeg', 'webp']

        if (
            !metadata.format ||
            !allowedFormats.includes(metadata.format) ||
            !metadata.width ||
            !metadata.height
        ) {
            await removeInvalidFile()
            return next(new BadRequestError('Некорректное изображение'))
        }

        const fileName = process.env.UPLOAD_PATH
            ? `/${process.env.UPLOAD_PATH}/${req.file.filename}`
            : `/${req.file?.filename}`
        return res.status(constants.HTTP_STATUS_CREATED).send({
            fileName,
            originalName: sanitizePlainText(
                basename(req.file.originalname).slice(0, 255)
            ),
        })
    } catch {
        await removeInvalidFile()
        return next(new BadRequestError('Некорректное изображение'))
    }
}

export default {}
