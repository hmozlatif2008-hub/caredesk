<?php

namespace App\Contracts\AI;

interface ConversationProvider
{
    /** @return array{reply: string, handoff_required: bool, provider_reference?: string} */
    public function respond(array $messages, array $approvedKnowledge): array;
}
