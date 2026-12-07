<?php

use App\Http\Controllers\Api\AccessoryApiController;
use App\Http\Controllers\Api\AssetApiController;
use App\Http\Controllers\Api\LicenseApiController;
use App\Http\Controllers\Api\UserApiController;
use Illuminate\Support\Facades\Route;

/*
| REST API v1 — authenticate with a Sanctum personal access token:
|   Authorization: Bearer <token>   (create tokens under User menu → API Tokens)
*/
Route::prefix('v1')->middleware('auth:sanctum')->group(function () {
    Route::apiResource('hardware', AssetApiController::class)->parameters(['hardware' => 'asset']);
    Route::post('/hardware/{asset}/checkout', [AssetApiController::class, 'checkout']);
    Route::post('/hardware/{asset}/checkin', [AssetApiController::class, 'checkin']);

    Route::apiResource('licenses', LicenseApiController::class);
    Route::apiResource('accessories', AccessoryApiController::class)->parameters(['accessories' => 'accessory']);
    Route::apiResource('users', UserApiController::class);
});
