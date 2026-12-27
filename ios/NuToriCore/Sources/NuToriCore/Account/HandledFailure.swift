import Foundation
import NuToriAPI
import OpenAPIRuntime

public enum HandledFailure: Sendable, Equatable, CaseIterable {
    case sync
    case healthRead
    case healthWrite
    case healthNutritionWrite
    case cacheSave
    case storeRecovery
    case photoUpload
    case mealPhotoCapture
    case composerDraftSave
    case reminderSchedule
    case cacheRead
    case notificationPermissionRequest
    case goalSetupRequest
    case appStoreSync

    // Sentry の課題の題と fingerprint に使い、過去の報告と突き合わせるので変えない
    public var reportName: String {
        switch self {
        case .sync: "sync"
        case .healthRead: "health_read"
        case .healthWrite: "health_write"
        case .healthNutritionWrite: "health_nutrition_write"
        case .cacheSave: "cache_save"
        case .storeRecovery: "store_recovery"
        case .photoUpload: "photo_upload"
        case .mealPhotoCapture: "meal_photo_capture"
        case .composerDraftSave: "composer_draft_save"
        case .reminderSchedule: "reminder_schedule"
        case .cacheRead: "cache_read"
        case .notificationPermissionRequest: "notification_permission_request"
        case .goalSetupRequest: "goal_setup_request"
        case .appStoreSync: "app_store_sync"
        }
    }

    public static func reported(_ error: any Error, as area: HandledFailure) -> HandledFailure? {
        if error.isCancelled || error.isUnreachableOrTimedOut || error.isAppBuildUnsupported
            || error.isHealthDataLocked || error.isHealthAuthorizationDenied
        {
            return nil
        }
        return area
    }
}

extension Error {
    // タスクの取り消しと、取り消した通信（アプリが取り消したときと、App スイッチャーで閉じたときや裏にいるあいだにシステムが取り消したとき）。
    // 生成したクライアントは、通信の途中のタスクの取り消しも ClientError に包むので、包まれた原因も見る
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

    // 端末のロック中はヘルスケアのデータが暗号化されていて、読み書きが `HKError.errorDatabaseInaccessible` で失敗する。
    // バックグラウンド配信でロック中に起こされると起き、アンカーを進めないので、次に起こされたときか開いたときに取り込む
    var isHealthDataLocked: Bool {
        healthKitErrorCode == 6
    }

    // ヘルスケアの許可を利用者が断っている（`HKError.errorAuthorizationDenied`）。
    // まだ聞いていない（`HKError.errorAuthorizationNotDetermined`、5）は送り続ける。許可を聞く前に読み書きする経路の抜けを見つける手がかりになるため（#1131）
    var isHealthAuthorizationDenied: Bool {
        healthKitErrorCode == 4
    }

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
