import { ErrorRequestHandler } from 'express'
import multer from 'multer'

const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    let statusCode = err.statusCode || 500

    if (err instanceof multer.MulterError) {
        statusCode = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400
    } else if (err instanceof SyntaxError && 'body' in err) {
        statusCode = 400
    }

    const message =
        statusCode === 500 ? 'На сервере произошла ошибка' : err.message

    if (statusCode === 500) {
        console.error(err)
    }

    res.status(statusCode).send({ message })
}

export default errorHandler
