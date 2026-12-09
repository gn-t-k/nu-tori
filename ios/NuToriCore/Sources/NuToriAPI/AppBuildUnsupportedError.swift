import OpenAPIRuntime

public struct AppBuildUnsupportedError: Error, Equatable {}

extension Error {
    /// 締め出しのエラーか。生成したクライアントは、ミドルウェアが投げたエラーを `ClientError` に包むので、中も見る
    public var isAppBuildUnsupported: Bool {
        switch self {
        case is AppBuildUnsupportedError:
            return true
        case let error as ClientError:
            return error.underlyingError.isAppBuildUnsupported
        // swiftlint:disable:next no_default_in_switch - エラーは型が開いていて、見分けないものが来る
        default:
            return false
        }
    }
}
