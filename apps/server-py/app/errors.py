class ApiError(Exception):
    def __init__(self, status_code: int, message: str, code: str = "ERROR"):
        super().__init__(message)
        self.status_code = status_code
        self.message = message
        self.code = code


class PendingPaymentExistsError(Exception):
    pass


class GatewayRejectedError(Exception):
    pass


class GatewayUnavailableError(Exception):
    pass
