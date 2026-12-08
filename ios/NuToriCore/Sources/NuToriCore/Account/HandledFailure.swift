import Foundation
import NuToriAPI
import OpenAPIRuntime

public enum HandledFailure: Sendable, Equatable, CaseIterable {
    case sync
    case healthRead
    case healthWrite
    /// 栄養をヘルスケアに書く・消すことに失敗した
    case healthNutritionWrite
    case cacheSave
    /// 端末の置き場を開けず、送り待ちを捨てたか、退避して作り直した
    case storeRecovery
    /// 写真の縮小版を送れなかった
    case photoUpload
    /// 記録忘れの通知を予約できなかった
    case reminderSchedule
    /// キャッシュを読めなかった
    case cacheRead
    /// 通知の許可を求められなかった
    case notificationPermissionRequest
    /// 目標の設定の要求（下見・目標案・自分で決める目標体重・目標を決める）が失敗したか、サーバーが断った
    case goalSetupRequest
    /// 「購入を復元」で App Store と取引を突き合わせられなかった（`AppStore.sync()`）
    case appStoreSync

    /// 送るときの名前。Sentry の課題の題と fingerprint に使い、過去の報告と突き合わせるので変えない
    public var reportName: String {
        switch self {
        case .sync: "sync"
        case .healthRead: "health_read"
        case .healthWrite: "health_write"
        case .healthNutritionWrite: "health_nutrition_write"
        case .cacheSave: "cache_save"
        case .storeRecovery: "store_recovery"
        case .photoUpload: "photo_upload"
        case .reminderSchedule: "reminder_schedule"
        case .cacheRead: "cache_read"
        case .notificationPermissionRequest: "notification_permission_request"
        case .goalSetupRequest: "goal_setup_request"
        case .appStoreSync: "app_store_sync"
        }
    }

    /// 取り消し（タスクの取り消しと通信の取り消し）、つながらない・時間切れ、締め出し（426）、ロック中のヘルスケア、ヘルスケアの許可を断っている（想定した結果）は送らない
    public static func reported(_ error: any Error, as area: HandledFailure) -> HandledFailure? {
        if error.isCancelled || error.isUnreachableOrTimedOut || error.isAppBuildUnsupported || error.isHealthDataLocked
            || error.isHealthAuthorizationDenied
        {
            return nil
        }
        return area
    }
}

extension Error {
    /// タスクの取り消しと、取り消した通信（アプリが取り消したときと、App スイッチャーで閉じたときや裏にいるあいだにシステムが取り消したとき）。
    /// 生成したクライアントは、通信の途中のタスクの取り消しも ClientError に包むので、包まれた原因も見る
    var isCancelled: Bool {
        switch self {
        case is CancellationError:
            return true
        case let error as ClientError:
            return error.underlyingError.isCancelled
        case let error as URLError:
            return error.code == .cancelled
        // swiftlint:disable:next no_default_in_switch - エラーは型が開いていて、見分けないものが来る
        default:
            return false
        }
    }

    /// 端末のロック中はヘルスケアのデータが暗号化されていて、読み書きが `HKError.errorDatabaseInaccessible` で失敗する。
    /// バックグラウンド配信でロック中に起こされると起き、アンカーを進めないので、次に起こされたときか開いたときに取り込む
    var isHealthDataLocked: Bool {
        healthKitErrorCode == 6
    }

    /// ヘルスケアの許可を利用者が断っている（`HKError.errorAuthorizationDenied`）。
    /// まだ聞いていない（`HKError.errorAuthorizationNotDetermined`、5）は送り続ける。許可を聞く前に読み書きする経路の抜けを見つける手がかりになるため（#1131）
    var isHealthAuthorizationDenied: Bool {
        healthKitErrorCode == 4
    }

    /// NuToriCore は HealthKit を import しないので、ドメインで見分けてコードを返す
    private var healthKitErrorCode: Int? {
        let error = self as NSError
        return error.domain == "com.apple.healthkit" ? error.code : nil
    }

    var isUnreachableOrTimedOut: Bool {
        let unreachableOrTimedOutCodes: Set<URLError.Code> = [
            .notConnectedToInternet, .timedOut, .networkConnectionLost,
            .cannotConnectToHost, .cannotFindHost, .dnsLookupFailed,
            .dataNotAllowed, .internationalRoamingOff, .callIsActive,
        ]
        switch self {
        case let error as ClientError:
            return error.underlyingError.isUnreachableOrTimedOut
        case let error as URLError:
            return unreachableOrTimedOutCodes.contains(error.code)
        // swiftlint:disable:next no_default_in_switch - エラーは型が開いていて、見分けないものが来る
        default:
            return false
        }
    }
}
