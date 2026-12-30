plugins {
    id("com.android.application")
}

android {
    namespace = "com.wizardrun.game"
    compileSdk = 37

    defaultConfig {
        applicationId = "com.wizardrun.game"
        minSdk = 26
        targetSdk = 37
        versionCode = 1
        versionName = "1.0"
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    // The web game itself is packaged, so there is no second copy to keep in step.
    sourceSets["main"].assets.srcDir("../wizard-run")
    androidResources {
        ignoreAssetsPattern = "!.*:!tools:!README.md"
    }
}
