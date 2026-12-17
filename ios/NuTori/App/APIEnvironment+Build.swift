import NuToriAPI

extension APIEnvironment {
    static var forThisBuild: APIEnvironment {
        #if DEBUG
            .development
        #else
            .production
        #endif
    }
}
