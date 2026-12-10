<?php

namespace App\Contracts\Voice;

interface TelephonyProvider
{
    public function startCall(string $destination, array $metadata = []): string;
    public function transferCall(string $callReference, string $destination): void;
    public function endCall(string $callReference): void;
}
