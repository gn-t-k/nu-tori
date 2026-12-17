import Foundation
import OpenAPIRuntime

public struct FailureCause: Sendable, Equatable {
    public let domain: String
    public let code: Int

    public init(_ error: any Error) {
        // 生成したクライアントは、どの失敗も ClientError に包むので、包まれた原因を見る
        let cause: any Error =
            switch error {
            case let error as ClientError: error.underlyingError
            // swiftlint:disable:next no_default_in_switch - エラーは型が開いていて、見分けないものが来る
            default: error
            }
        let bridged = cause as NSError
        domain = bridged.domain
        code = bridged.code
    }
}
