jQuery(document).ready(function($) {
    console.log('AI Search Bar admin JS loaded');

    $('#sync-products-btn').on('click', function() {
        console.log('Sync button clicked');
        let offset = 0;
        const statusDiv = $('#sync-status');

        function runBatch() {
            $('#sync-products-btn').prop('disabled', true);
            statusDiv.text(`Syncing products from ${offset}...`);

            $.post(AISearchSync.ajax_url, {
                action: 'ai_search_sync_run',
                nonce: AISearchSync.nonce,
                offset: offset,
            }, function(response) {
                if (response.success) {
                    if (response.data.done) {
                        statusDiv.text(`Sync complete! Total products synced: ${offset}`);
                        $('#sync-products-btn').prop('disabled', false);
                    } else {
                        offset = response.data.next_offset;
                        statusDiv.text(`Synced batch of ${response.data.count} products. Continuing...`);
                        setTimeout(runBatch, 500);
                    }
                } else {
                    statusDiv.text(`Error: ${response.data.message}`);
                    $('#sync-products-btn').prop('disabled', false);
                }
            });
        }

        runBatch();
    });
});
